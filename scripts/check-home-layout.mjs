import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import sharp from 'sharp';

// Use the same explicit base for the preview server, the URL and the built app.
const rawBase = process.env.VITE_BASE_PATH || '/q-drop/';
const trimmed = rawBase.replace(/^\/+|\/+$/g, '');
const base = trimmed ? '/' + trimmed + '/' : '/';
const url = 'http://127.0.0.1:4173' + base;
const coreIds = ['core_standard','core_caliber','core_cartographer','core_heavy','core_chaotic','core_greedy'];
// Validate source alpha, not just file extension or apparent dark backgrounds.
for (const id of coreIds) {
    const source = sharp('src/assets/art/' + id + '.webp');
    const info = await source.metadata();
    assert.equal(info.hasAlpha, true, id + ' lacks alpha');
    assert.equal(info.width,160); assert.equal(info.height,160);
    const { data } = await source.ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const corners = [0,159,159*160,160*160-1];
    assert.ok(corners.every(p=>data[p*4+3]===0), id+' opaque corners');
    let transparent=0, opaque=0;
    for(let i=3;i<data.length;i+=4){if(data[i]===0)transparent++;if(data[i]>=240)opaque++;}
    assert.ok(transparent>2560 && opaque>2560,id+' missing visible subject or transparent border');
}
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'inherit', env: { ...process.env, VITE_BASE_PATH: base } });
let browser;
try {
    for (let attempt = 0; attempt < 80; attempt++) {
        try { if ((await fetch(url)).ok) break; } catch { /* wait for preview */ }
        if (attempt === 79) throw new Error('Vite preview not reachable');
        await new Promise(resolve => setTimeout(resolve, 250));
    }
    await mkdir('home-screenshots', { recursive: true });
    browser = await chromium.launch({ headless: true });
    const cases = [
        { width: 320, height: 568, lang: 'it', saved: true },
        { width: 360, height: 640, lang: 'it', saved: true },
        { width: 390, height: 700, lang: 'en', saved: true },
        { width: 390, height: 844, lang: 'it', saved: true },
        { width: 430, height: 932, lang: 'en', saved: false },
        { width: 844, height: 390, lang: 'it', saved: true },
        { width: 1280, height: 800, lang: 'en', saved: false },
    ];
    for (const config of cases) {
        const { width, height, lang, saved } = config;
        const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
        await page.addInitScript(({ lang, saved }) => {
            if (sessionStorage.getItem('qdrop-layout-fixture')) return;
            sessionStorage.setItem('qdrop-layout-fixture','1');
            localStorage.setItem('qdrop_settings_save', JSON.stringify({ language: lang, masterVolume: 0, vfxEnabled: false }));
            localStorage.setItem('qdrop_meta_save', JSON.stringify({ selectedCore: 'core_caliber', quantumFragments: 297, hasSeenTutorial: true, coreMastery: { version:1, cores:{ core_standard:{bestPhase:6,runsStarted:1,lifetime:{fusions:110},tier3:true,claimedRewards:[1,2,3]}, core_cartographer:{bestPhase:3, runsStarted:1, lifetime:{beaconCaptures:8}, claimedRewards:[]} }, receipts:{} } }));
            localStorage.setItem('qdrop_stats_save', JSON.stringify({ bestPhase: 6, maxMerge: 8, maxCombo: 3 }));
            if (saved) localStorage.setItem('qdrop_active_run', JSON.stringify({ gameState: 'playing', phase: 1 }));
        }, { lang, saved });
        page.on('pageerror', error => console.error('Browser error:', error.message));
        page.on('requestfailed', request => console.error('Request failed:', request.url(), request.failure()?.errorText));
        const response = await page.goto(url);
        assert.ok(response?.ok(), 'Preview failed to load: ' + response?.status());
        try {
            await page.locator('.qdrop-menu-nav').waitFor({ timeout: 15000 });
        } catch (error) {
            await page.screenshot({ path: `home-screenshots/${width}x${height}-${lang}-failure.png`, fullPage: true });
            console.error('Failed at', page.url(), await page.locator('body').innerText());
            throw error;
        }
        await page.evaluate(() => document.fonts.ready);
        await page.locator('.qdrop-core-art img').waitFor();
        await page.waitForFunction(() => [...document.querySelectorAll('.qdrop-core-art img,.qdrop-home-tile img')].every(i => i.complete && i.naturalWidth > 0));
        const layout = await page.evaluate(() => {
            const rect = el => el.getBoundingClientRect();
            const contained = (inner, outer) => inner.left >= outer.left - 1 && inner.top >= outer.top - 1 && inner.right <= outer.right + 1 && inner.bottom <= outer.bottom + 1;
            const groups = [...document.querySelectorAll('.qdrop-home-nav-grid')];
            const issues = [];
            const icons = [...document.querySelectorAll('.qdrop-home-tile-icon img')];
            if (icons.length !== 6 || new Set(icons.map(img => img.src)).size !== 6) issues.push('navigation artwork missing or duplicated');
            if (icons.some(img => !img.complete || !img.naturalWidth)) issues.push('unloaded navigation artwork');
            if (Math.max(...icons.map(img => rect(img).width)) - Math.min(...icons.map(img => rect(img).width)) > 1) issues.push('unequal navigation artwork sizes');
            for (const group of groups) {
                const tiles = [...group.querySelectorAll('button')];
                if (tiles.length !== 3) issues.push('tile count');
                if (Math.max(...tiles.map(t => rect(t).height)) - Math.min(...tiles.map(t => rect(t).height)) > 1) issues.push('unequal tile heights');
                for (const tile of tiles) {
                    const label = tile.querySelector('.qdrop-home-tile-label');
                    if (!contained(rect(label), rect(tile)) || label.scrollWidth > label.clientWidth + 1) issues.push('clipped label: ' + label.textContent);
                    if (rect(tile).height < 43) issues.push('short tap target');
                }
            }
            const art = document.querySelector('.qdrop-core-art img');
            if (!contained(rect(art), rect(document.querySelector('.qdrop-core-chamber')))) issues.push('cropped core image');
            if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('horizontal overflow');
            if (document.documentElement.scrollHeight > innerHeight + 1) issues.push('vertical overflow: '+ document.documentElement.scrollHeight + ' > ' + innerHeight);
            for (const selector of ['.qdrop-menu-header','.qdrop-menu-intro','.qdrop-core-bay','.qdrop-menu-nav','.qdrop-core-mastery-action']) {
                const bounds = rect(document.querySelector(selector));
                if (bounds.top < -1 || bounds.bottom > innerHeight + 1) issues.push(selector + ' outside viewport: ' + bounds.top + '..' + bounds.bottom);
            }
            const mastery = rect(document.querySelector('.qdrop-core-mastery-action'));
            const equip = rect(document.querySelector('.qdrop-core-status,.qdrop-core-action'));
            if (Math.abs(mastery.top - equip.top) > 1 || mastery.height < 43 || equip.height < 43) issues.push('core actions not aligned or too small');
            return issues;
        });
        await page.screenshot({ path: `home-screenshots/${width}x${height}-${lang}.png`, fullPage: true });
        assert.deepEqual(layout, [], JSON.stringify(config));
        // Navigation remains functional and changing the viewed core does not select it.
        await page.getByRole('button', { name: lang === 'it' ? 'Nucleo successivo' : 'Next core' }).click();
        await page.waitForFunction(() => document.querySelector('.qdrop-core-bay').dataset.core === 'core_cartographer');
        // Every core, including locked cores and longer descriptions, must fit without scrolling.
        for (const core of ['core_standard','core_caliber','core_cartographer','core_heavy','core_chaotic','core_greedy']) {
            await page.locator('.qdrop-core-pagination button').nth(['core_standard','core_caliber','core_cartographer','core_heavy','core_chaotic','core_greedy'].indexOf(core)).click();
            await page.waitForFunction(id => document.querySelector('.qdrop-core-bay').dataset.core === id, core);
            await page.waitForFunction(id => { const img = document.querySelector('.qdrop-core-art img'); return img?.complete && img.naturalWidth === 160 && img.src.includes(id); }, core);
            assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight+1 && document.querySelector('.qdrop-menu-nav').getBoundingClientRect().bottom <= innerHeight+1), JSON.stringify({config,core,issue:'vertical overflow'}));
        }
        await page.locator('.qdrop-core-pagination button').nth(2).click();
        // Compare actual browser geometry and computed styles, not class names alone.
        const waitForPanel = async selector => {
            await page.waitForFunction(selector => {
                const panel = document.querySelector(selector);
                const overlay = panel?.closest('.qdrop-overlay');
                if (!panel || !overlay) return false;
                const visible = element => Number(getComputedStyle(element).opacity) >= .999;
                const transform = getComputedStyle(panel).transform;
                const centered = transform === 'none' || Math.abs(new DOMMatrixReadOnly(transform).m42) < .5;
                return visible(panel) && visible(overlay) && centered;
            }, selector);
        };
        const panelMetrics = async selector => page.locator(selector).evaluate(panel => {
            const header = panel.querySelector('.qdrop-panel-heading');
            const title = header.querySelector('h2');
            const close = header.querySelector('button');
            const toolbar = panel.querySelector('.qdrop-terminal-balance');
            const rect = element => element.getBoundingClientRect();
            const p = rect(panel), h = rect(header), b = rect(toolbar), x = rect(close);
            const style = getComputedStyle(panel), type = getComputedStyle(title);
            return {
                width: p.width, height: p.height, padding: style.padding,
                radius: style.borderRadius, border: style.borderColor,
                headingLeft: h.left - p.left, headingRight: p.right - h.right, headingTop: h.top - p.top,
                headingHeight: h.height, toolbarLeft: b.left - p.left, toolbarRight: p.right - b.right,
                toolbarHeight: b.height, closeWidth: x.width, closeHeight: x.height,
                font: type.fontFamily, fontSize: type.fontSize, weight: type.fontWeight,
            };
        });
        await page.locator('.qdrop-home-nav-progression button').nth(2).click();
        await page.locator('#qdrop-meta-title').waitFor();
        await waitForPanel('.qdrop-meta-panel');
        const terminal = await panelMetrics('.qdrop-meta-panel');
        await page.screenshot({ path: `home-screenshots/${width}x${height}-${lang}-terminal.png`, fullPage: true });
        await page.keyboard.press('Escape');
        await page.locator('#qdrop-meta-title').waitFor({ state: 'hidden' });
        await page.locator('.qdrop-archive-link').click();
        await page.locator('#archive-title').waitFor();
        await page.locator('.qdrop-archive-panel').evaluate(el => Promise.all(el.getAnimations().map(anim => anim.finished.catch(() => {}))));
        await waitForPanel('.qdrop-archive-panel');
        const archive = await panelMetrics('.qdrop-archive-panel');
        for (const [key, value] of Object.entries(terminal)) {
            if (typeof value === 'number') assert.ok(Math.abs(value - archive[key]) <= 1, `${key}: terminal ${value}, archive ${archive[key]}`);
            else assert.equal(archive[key], value, key);
        }
        assert.equal(archive.padding, '0px');
        assert.ok(archive.headingLeft <= 1 && archive.headingRight <= 1 && archive.headingTop <= 1, 'header must touch inner frame');
        await page.waitForFunction(() => [...document.querySelectorAll('.qdrop-archive-panel img')].every(i => i.complete && i.naturalWidth > 0));
        const archiveIssues = await page.evaluate(() => {
            const panel = document.querySelector('.qdrop-archive-panel');
            const heading = panel.querySelector('.qdrop-panel-heading.qdrop-terminal-heading');
            const body = panel.querySelector('.qdrop-archive-body');
            const bounds = panel.getBoundingClientRect();
            const issues = [];
            if (!heading || getComputedStyle(heading).backgroundImage === 'none') issues.push('shared heading missing');
            if (bounds.left < -1 || bounds.right > innerWidth + 1 || bounds.bottom > innerHeight + 1) issues.push('archive outside viewport');
            if (body.clientHeight < 60 || body.scrollWidth > body.clientWidth + 1) issues.push('archive body clipped');
            return issues;
        });
        await page.screenshot({ path: `home-screenshots/${width}x${height}-${lang}-archive.png`, fullPage: true });
        assert.deepEqual(archiveIssues, [], JSON.stringify(config));
        await page.locator('.qdrop-archive-panel select').selectOption('physics');
        assert.equal(await page.locator('.qdrop-archive-entry').count(), 4);
        await page.keyboard.press('Escape');
        await page.locator('#archive-title').waitFor({ state: 'hidden' });
        await page.locator('.qdrop-core-mastery-action').click();
        await page.locator('#mastery-title').waitFor();
        await page.locator('.qdrop-mastery-panel').evaluate(el => Promise.all(el.getAnimations().map(anim => anim.finished.catch(() => {}))));
        await waitForPanel('.qdrop-mastery-panel');
        const mastery = await panelMetrics('.qdrop-mastery-panel');
        assert.equal(await page.locator('.qdrop-mastery-rank').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, 'rank row overflow');
        assert.equal(await page.locator('.qdrop-mastery-body').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, 'mastery body overflow');
        for (const [key, value] of Object.entries(terminal)) {
            if (typeof value === 'number') assert.ok(Math.abs(value - mastery[key]) <= 1, `mastery ${key}: terminal ${value}, mastery ${mastery[key]}`);
            else assert.equal(mastery[key], value, key);
        }
        await page.waitForFunction(() => [...document.querySelectorAll('.qdrop-mastery-panel img')].every(i => i.complete && i.naturalWidth > 0));
        assert.equal(await page.locator('.qdrop-mastery-card').count(), 3);
        await page.locator('.qdrop-mastery-panel select').selectOption('core_cartographer');
        await page.locator('.qdrop-mastery-card button:not(:disabled)').click();
        await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_meta_save')).quantumFragments === 302);
        assert.equal(await page.locator('.qdrop-mastery-card button:not(:disabled)').count(), 0);
        assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('qdrop_meta_save')).coreMastery.cores.core_cartographer.claimedRewards), [1]);
        await page.locator('.qdrop-mastery-panel select').selectOption('core_caliber');
        assert.equal(await page.locator('.qdrop-mastery-card button:disabled').count(), 3);
        await waitForPanel('.qdrop-mastery-panel');
        await page.screenshot({path: `home-screenshots/${width}x${height}-${lang}-mastery.png`});
        await page.locator('.qdrop-config-tabs button').nth(1).click();
        assert.equal(await page.locator('.qdrop-config-card').count(),3);
        assert.equal(await page.locator('.qdrop-config-equip:disabled').count(),3);
        await page.locator('.qdrop-mastery-panel select').selectOption('core_standard');
        await page.locator('[data-config="core_standard:synthesis"] button').click();
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_meta_save')).equippedConfigurations?.core_standard==='core_standard:synthesis');
        assert.equal(await page.locator('[data-config="core_standard:synthesis"]').getAttribute('data-equipped'),'true');
        await page.screenshot({path:`home-screenshots/${width}x${height}-${lang}-configurations.png`});
        await page.locator('.qdrop-config-tabs button').first().click();
        await page.keyboard.press('Escape');
        await page.locator('#mastery-title').waitFor({state:'hidden'});
        await page.reload();
        await page.locator('.qdrop-core-mastery-action').waitFor();
        await page.locator('.qdrop-core-mastery-action').click();
        await page.locator('.qdrop-mastery-panel select').selectOption('core_cartographer');
        assert.equal(await page.locator('.qdrop-mastery-card button:not(:disabled)').count(), 0);
        assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('qdrop_meta_save')).quantumFragments), 302);
        await page.close();
        console.info('Home layout passed', JSON.stringify(config));
    }
    // Real UI actions, not the hook simulation: begin an eligible run, capture
    // beacons, reload/resume, then exercise the phase-clear and reward boundary.
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
        if (sessionStorage.getItem('mastery-e2e')) return;
        sessionStorage.setItem('mastery-e2e', '1');
        localStorage.setItem('qdrop_meta_save', JSON.stringify({ selectedCore: 'core_cartographer', quantumFragments: 297, hasSeenTutorial: true }));
        localStorage.setItem('qdrop_settings_save', JSON.stringify({ language: 'it', masterVolume: 0, musicVolume: 0, sfxVolume: 0, turboMode: true, vfxEnabled: false }));
    });
    const active = () => page.evaluate(() => JSON.parse(localStorage.getItem('qdrop_active_run')));
    const meta = () => page.evaluate(() => JSON.parse(localStorage.getItem('qdrop_meta_save')));
    const countBeacons = async () => (await meta()).coreMastery.cores.core_cartographer?.lifetime.beaconCaptures || 0;
    const resume = async () => {
        await page.reload();
        await page.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
        await page.locator('.qdrop-launch-rail').waitFor();
    };
    await page.goto(url);
    await page.locator('.qdrop-menu-actions .qdrop-play-button').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_active_run'))?.masteryRun?.eligible === true);
    const runId = (await active()).masteryRun.runId;
    await page.locator('.qdrop-launch-key[data-signal=beacon]:not([disabled])').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_meta_save'))?.coreMastery?.cores?.core_cartographer?.lifetime?.beaconCaptures === 1);
    const before = await active();
    assert.equal(before.masteryRun.totals.beaconCaptures, 1);
    await resume();
    assert.equal((await active()).masteryRun.runId, runId);
    assert.deepEqual((await active()).masteryRun.totals, before.masteryRun.totals);
    assert.equal(await countBeacons(), 1);
    assert.equal((await active()).rngState, before.rngState);
    for (let i=0;i<2;i++) {
        const previous = await active();
        await page.locator('.qdrop-launch-key:not([disabled])').first().click();
        await page.waitForFunction(n => JSON.parse(localStorage.getItem('qdrop_active_run'))?.moveCounter > n, previous.moveCounter);
    }
    await page.locator('.qdrop-launch-key[data-signal=beacon]:not([disabled])').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_meta_save'))?.coreMastery?.cores?.core_cartographer?.lifetime?.beaconCaptures === 2);
    assert.equal((await active()).masteryRun.runId, runId);
    // Controlled checkpoint at the phase-3 boundary: only the setup is synthetic;
    // the fusion, phase clear, reward availability and claim use the actual UI.
    await page.evaluate(() => {
        const a = JSON.parse(localStorage.getItem('qdrop_active_run'));
        Object.assign(a, { phase:3, score:2999, targetScore:3000, movesLeft:10, boardAngle:0,
            movesToGravityShift:5, moveCounter:0, nextPiece:1, activeAnomaly:null, pendingAnomaly:null, gridHazards:[],
            blocks:[{id:'e2e-a',r:4,c:0,val:1},{id:'e2e-b',r:4,c:1,val:1}],
            navigation:{lastPrecision:-3,lastBeacon:-1,captures:0,lastBreach:-1} });
        a.masteryRun.highestClearedPhase=2;
        localStorage.setItem('qdrop_active_run', JSON.stringify(a));
    });
    await resume();
    await page.locator('.qdrop-launch-key.drop-col-2').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_meta_save'))?.coreMastery?.cores?.core_cartographer?.bestPhase === 3);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('qdrop_active_run'))?.gameState === 'shop');
    const balance = (await meta()).quantumFragments;
    await page.reload();
    await page.locator('.qdrop-core-mastery-action').click();
    await page.locator('.qdrop-mastery-card button:not(:disabled)').click();
    await page.waitForFunction(balance => JSON.parse(localStorage.getItem('qdrop_meta_save')).quantumFragments === balance + 5, balance);
    assert.deepEqual((await meta()).coreMastery.cores.core_cartographer.claimedRewards, [1]);
    await page.reload();
    await page.locator('.qdrop-core-mastery-action').click();
    assert.equal(await page.locator('.qdrop-mastery-card button:not(:disabled)').count(), 0);
    assert.equal((await meta()).quantumFragments, balance + 5);
    assert.deepEqual(errors, [], 'uncaught browser errors');
    await page.screenshot({path:'home-screenshots/mastery-e2e-claimed.png'});
    await page.close();
    console.info('Mastery UI real launch/resume and phase-clear boundary passed');
} finally {
    await browser?.close();
    server.kill();
}
