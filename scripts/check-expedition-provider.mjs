import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir,writeFile,readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const base='/q-drop/',url='http://127.0.0.1:4174'+base;
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'inherit',env:{...process.env,VITE_BASE_PATH:base}});
let browser;
const out=[];
const read=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_active_run')));
const meta=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_meta_save')));
async function waitStable(page,fn,arg){
    await page.waitForFunction(([source,value])=>{
        const s=JSON.parse(localStorage.getItem('qdrop_active_run'));
        return s&&s.phaseJournal?.receipt===null&&!s.runRoute?.pendingIntent&&
            (source==='phase'?s.phase===value:source==='shop'?s.gameState==='shop':source==='sequence'?s.phaseJournal.sequence>value:s.runRoute?.mode===value);
    },[fn,arg],{timeout:20000});
}
async function resume(page){
    await page.reload();
    await page.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
}
async function fixture(page,patch){
    await page.evaluate(p=>{const s=JSON.parse(localStorage.getItem('qdrop_active_run'));Object.assign(s,p);localStorage.setItem('qdrop_active_run',JSON.stringify(s));},patch);
    await resume(page);
}
try{
    for(let i=0;i<80;i++){
        try{if((await fetch(url)).ok)break;}catch{/* server startup */}
        if(i===79)throw Error('preview unavailable');
        await new Promise(resolve=>setTimeout(resolve,250));
    }
    await mkdir('expedition-screenshots',{recursive:true});
    const manifest=JSON.parse(await readFile('docs/ATLAS_ART_MANIFEST.json','utf8'));
    let artBytes=0;
    for(const a of manifest.assets){
        const bytes=await readFile(a.path);artBytes+=bytes.length;
        assert.equal(bytes.length,a.bytes,a.path+' byte count');
        assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),a.gitBlobSha,a.path+' git blob integrity');
        const info=await sharp(bytes).metadata();
        assert.equal(info.width,a.width);assert.equal(info.height,a.height);
        if(a.kind==='route'){
            const {data}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
            assert.equal(data[3],0,a.path+' transparent corner');
            let visible=0;for(let i=3;i<data.length;i+=4)if(data[i]>=200)visible++;
            assert.ok(visible>1000,a.path+' visible artwork');
        }
    }
    assert.equal(artBytes,manifest.totalBytes);assert.ok(artBytes<=1572864);
    const renderManifest=JSON.parse(await readFile('src/assets/art/expedition-rendered/manifest.json','utf8'));
    let renderedBytes=0;
    for(const a of renderManifest.assets){
        const bytes=await readFile('src/assets/art/expedition-rendered/'+a.name);renderedBytes+=bytes.length;
        assert.equal(bytes.length,a.bytes,a.name+' byte count');
        assert.equal(createHash('sha256').update(bytes).digest('hex'),a.sha256,a.name+' integrity');
        const info=await sharp(bytes).metadata();assert.equal(info.width,a.width);assert.equal(info.height,a.height);
        if(a.kind!=='environment'){
            const {data,info:raw}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
            const alpha=(x,y)=>data[(y*raw.width+x)*4+3];
            assert.equal(alpha(0,0),0,a.name+' transparent corner');
            if(a.kind==='chassis')assert.equal(alpha(raw.width>>1,raw.height>>1),0,a.name+' transparent gameplay aperture');
            let visible=0;for(let i=3;i<data.length;i+=4)if(data[i]>=200)visible++;
            assert.ok(visible>1000,a.name+' visible artwork');
        }
    }
    assert.equal(renderedBytes,renderManifest.totalBytes);
    assert.ok(renderedBytes<=1572864);
    await writeFile('expedition-screenshots/render-manifest.json',JSON.stringify(renderManifest,null,2));
    browser=await chromium.launch();
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
        if(sessionStorage.getItem('expedition-fixture'))return;
        sessionStorage.setItem('expedition-fixture','1');
        localStorage.setItem('qdrop_meta_save',JSON.stringify({selectedCore:'core_standard',quantumFragments:100,hasSeenTutorial:true}));
        localStorage.setItem('qdrop_settings_save',JSON.stringify({language:'it',masterVolume:0,musicVolume:0,sfxVolume:0,turboMode:true,vfxEnabled:false}));
    });
    await page.goto(url);
    await page.getByRole('button',{name:'Seed',exact:true}).click();
    await page.locator('.qdrop-seed-form input').fill('QDR2|core_standard:equilibrium|ATLAS-QA-1');
    assert.equal(await page.locator('.qdrop-seed-form button[type=submit]').isEnabled(),true);
    await page.locator('.qdrop-seed-form button[type=submit]').click();
    await waitStable(page,'mode','expedition');
    const initial=await read(page);
    assert.equal(initial.version,4);assert.equal(initial.phase,1);assert.equal(initial.runLoadout.mode,'manual');
    assert.equal(initial.masteryRun.eligible,false);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_stats_save')).totalRuns),1);
    // Real launch and reload, using only browser controls.
    await page.locator('.qdrop-launch-key.drop-col-2').click();
    await waitStable(page,'sequence',initial.phaseJournal.sequence);
    const launched=await read(page);
    assert.ok(launched.moveCounter>initial.moveCounter);
    await resume(page);
    await page.locator('.qdrop-launch-rail').waitFor();
    assert.equal((await read(page)).rngState,launched.rngState);
    out.push({case:'actual launch and resume',ok:true});
    // Controlled near-clear checkpoint (not claimed as naturally played).
    await fixture(page,{score:999,boardAngle:0,blocks:[{id:'qa-a',r:4,c:0,val:1},{id:'qa-b',r:4,c:1,val:1}],nextPiece:1,movesLeft:10});
    await page.locator('.qdrop-launch-key.drop-col-2').click();
    await waitStable(page,'shop');
    // Use full motion for the deliberately interrupted cinematic case.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('qdrop_settings_save'));localStorage.setItem('qdrop_settings_save',JSON.stringify({...s,vfxEnabled:true,turboMode:false}));});
    await resume(page);
    await page.locator('.qdrop-next-phase').click();
    await page.locator('[data-atlas-test=true]').waitFor();
    await page.screenshot({path:'expedition-screenshots/atlas-qa.png'});
    const node=page.locator('[data-route-type=transit]');
    await node.click();
    await page.locator('[data-confirm-route]').click();
    // Interrupt during the real 560ms cinematic, after durable intent.
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_active_run'))?.runRoute?.pendingIntent,{},{timeout:10000});
    const pending=await read(page),beforeGold=pending.gold,beforeFragments=(await meta(page)).quantumFragments;
    await page.locator('[data-expedition-jump]').waitFor();
    assert.equal(await page.locator('[data-expedition-jump]').getAttribute('data-duration'),'560');
    assert.ok(pending.runRoute.pendingIntent);
    await resume(page);
    await waitStable(page,'phase',2);
    const after=await read(page);
    assert.equal(after.runRoute.activeNode.type,'transit');assert.equal(after.targetScore,2000);
    assert.equal(after.baseMoves,24);assert.equal(after.runRoute.history.length,1);
    assert.ok(after.gold>=beforeGold);assert.ok((await meta(page)).quantumFragments>=beforeFragments);
    assert.equal(await page.locator('[data-expedition-jump]').count(),0,'recovery must not replay cinematic');
    await page.screenshot({path:'expedition-screenshots/phase2-resumed.png'});
    out.push({case:'controlled clear and durable route reload',ok:true});
    // Fault injected only in active save, not in gameplay. Fail closed and
    // preserve previous bytes; reload reopens the prior stable board.
    await page.evaluate(()=>{
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,value){if(key==='qdrop_active_run')throw Error('QA quota');return original.call(this,key,value);};
    });
    const stable=await read(page);
    await page.locator('.qdrop-launch-key:not([disabled])').first().click();
    await page.locator('[data-recovery-required=true]').waitFor({timeout:20000});
    assert.deepEqual(await read(page),stable);
    await resume(page);
    await page.locator('.qdrop-launch-rail').waitFor();
    assert.equal((await read(page)).rngState,stable.rngState);
    out.push({case:'active storage fault, reload recovery',ok:true});
    // Real partial multi-key write: active checkpoint and meta ledger succeed,
    // stats write fails. A reload must acknowledge only the missing ledger.
    await page.evaluate(()=>{
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,value){if(key==='qdrop_stats_save')throw Error('QA stats quota');return original.call(this,key,value);};
    });
    await page.locator('.qdrop-launch-key:not([disabled])').first().click();
    await page.locator('[data-recovery-required=true]').waitFor({timeout:20000});
    const receipt=await read(page);
    assert.ok(receipt.phaseJournal.receipt);
    const wallet=await meta(page),runId=receipt.runRoute.runId,sequence=receipt.phaseJournal.sequence;
    assert.equal(wallet.expeditionReceipts[runId].sequence,sequence);
    const walletBalance=wallet.quantumFragments;
    await resume(page);
    await waitStable(page,'phase',2);
    assert.equal((await meta(page)).quantumFragments,walletBalance);
    assert.ok(await page.evaluate(id=>JSON.parse(localStorage.getItem('qdrop_stats_save')).expeditionReceipts[id].sequence,runId)>=sequence);
    out.push({case:'partial profile/statistics write, idempotent recovery',ok:true});
    // Controlled phase-two clear: verify both boss choices are bound from
    // the actual engine and the selected alternate is installed unchanged.
    await fixture(page,{score:1999,boardAngle:0,blocks:[{id:'qa-c',r:4,c:0,val:1},{id:'qa-d',r:4,c:1,val:1}],nextPiece:1,movesLeft:10});
    await page.locator('.qdrop-launch-key.drop-col-2').click();
    await waitStable(page,'shop');
    const bossShop=await read(page);
    assert.equal(bossShop.runRoute.bossOffer.ids.length,2);
    assert.equal(new Set(bossShop.runRoute.bossOffer.ids).size,2);
    await page.locator('.qdrop-next-phase').click();
    await page.locator('[data-atlas-test=true]').waitFor();
    assert.equal(await page.locator('[data-route-type=boss]').count(),2);
    await page.locator('[data-route-type=boss]').nth(1).click();
    await page.locator('[data-confirm-route]').click();
    await page.locator('[data-expedition-jump]').waitFor();
    await page.waitForTimeout(170);
    await page.screenshot({path:'expedition-screenshots/cinematic-boss-jump.png',animations:'allow'});
    await waitStable(page,'phase',3);
    assert.equal(await page.locator('[data-expedition-jump]').count(),0);
    const boss=await read(page);
    assert.equal(boss.runRoute.activeNode.anomalyId,bossShop.runRoute.bossOffer.ids[1]);
    assert.equal(boss.activeAnomaly.id,boss.runRoute.activeNode.anomalyId);
    assert.equal(boss.targetScore,3000);
    out.push({case:'controlled phase-two clear and alternate boss entry',ok:true});
    await page.screenshot({path:'expedition-screenshots/boss-entry.png'});
    assert.deepEqual(errors,[]);
    await page.close();
    // QDR1 explicitly remains Classic in the same opt-in build.
    const classic=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await classic.addInitScript(()=>{if(!sessionStorage.getItem('classic-qa')){sessionStorage.setItem('classic-qa','1');localStorage.setItem('qdrop_meta_save',JSON.stringify({hasSeenTutorial:true}));localStorage.setItem('qdrop_settings_save',JSON.stringify({masterVolume:0,vfxEnabled:false,turboMode:true,language:'it'}));}});
    await classic.goto(url);
    await classic.getByRole('button',{name:'Seed',exact:true}).click();
    await classic.locator('.qdrop-seed-form input').fill('QDR1|core_standard:equilibrium|CLASSIC-QA');
    await classic.locator('.qdrop-seed-form button[type=submit]').click();
    await classic.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_active_run'))?.runRoute?.mode==='classic');
    assert.equal((await read(classic)).phaseJournal,null);
    out.push({case:'QDR1 Classic in opt-in build',ok:true});
    await classic.close();
    // Controlled fixtures are generated by the actual route reducer in Vitest.
    // They exercise all themes, not naturally played deep-phase runs.
    const visualFixtures=JSON.parse(await readFile('atlas-visual-fixtures.json','utf8'));
    const sizes=[[320,568],[360,640],[390,700],[390,844],[430,932],[844,390],[1280,800]];
    for(const f of visualFixtures)for(const language of ['it','en']){
        const route=f.route,phase=route.activeNode.p,spec=route.activeNode.spec;
        const shop=f.kind==='atlas',sector=shop?Math.floor(phase/3)+1:Math.floor((phase-1)/3)+1;
        const theme=['fracture','forge','probability','entropy'][(sector-1)%4];
        const vp=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
        const issues=[];vp.on('pageerror',e=>issues.push(e.message));
        const snapshot={...initial,runSeed:route.seed,runRoute:route,masteryRun:f.masteryRun,phase,
            gameState:shop?'shop':'playing',targetScore:spec.target,baseMoves:spec.moves,movesLeft:spec.moves,
            score:shop?spec.target:Math.floor(spec.target*.28),gold:100,activeAnomaly:null,
            pendingAnomaly:null,alternateAnomaly:null,blocks:[{id:'vis-1',r:4,c:0,val:1},{id:'vis-2',r:4,c:1,val:3},{id:'vis-3',r:4,c:2,val:5},{id:'vis-4',r:4,c:3,val:-1},{id:'vis-5',r:3,c:1,val:2}],
            phaseJournal:{version:1,sequence:0,receipt:null}};
        await vp.addInitScript(({snapshot:s,language})=>{
            if(sessionStorage.getItem('visual-fixture'))return;
            sessionStorage.setItem('visual-fixture','1');
            localStorage.setItem('qdrop_meta_save',JSON.stringify({hasSeenTutorial:true,quantumFragments:100}));
            localStorage.setItem('qdrop_settings_save',JSON.stringify({language,masterVolume:0,vfxEnabled:false,turboMode:true}));
            localStorage.setItem('qdrop_active_run',JSON.stringify(s));
        },{snapshot,language});
        await vp.goto(url);
        await vp.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
        if(shop){await vp.locator('.qdrop-next-phase').click();await vp.locator('[data-atlas=true]').waitFor();}
        else await vp.locator('.qdrop-launch-rail').waitFor();
        const themeSelector=shop?'[data-atlas=true]':'[data-scene=playing]';
        assert.equal(await vp.locator(themeSelector).getAttribute('data-sector-theme'),theme);
        for(const [width,height] of sizes){
            await vp.setViewportSize({width,height});
            await vp.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
            const layout=await vp.evaluate(({shop})=>{
                const bounds=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
                const root=document.querySelector(shop?'.qdrop-atlas-shell':'.qdrop-arena-layout');
                const elements=[...document.querySelectorAll(shop?'.atlas-node':'.qdrop-well')];
                const buttons=[...document.querySelectorAll(shop?'button.atlas-node,[data-confirm-route]':'.qdrop-launch-key')];
                const overlaps=shop?elements.flatMap((a,i)=>elements.slice(i+1).filter(b=>{
                    const x=bounds(a),y=bounds(b);return Math.min(x.right,y.right)-Math.max(x.x,y.x)>3&&Math.min(x.bottom,y.bottom)-Math.max(x.y,y.y)>3;
                })).length:0;
                const overflow=[...root.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&e.getBoundingClientRect().width>0).slice(0,12).map(e=>({class:e.getAttribute('class'),right:e.getBoundingClientRect().right}));
                return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,root:bounds(root),count:elements.length,overflow,
                    overlaps,buttons:buttons.map(bounds),missingArt:[...root.querySelectorAll('img')].filter(i=>!i.complete||!i.naturalWidth).length};
            },{shop});
            await vp.screenshot({path:'expedition-screenshots/'+f.kind+'-'+theme+'-'+width+'x'+height+(language==='en'?'-en':'')+'.png'});
            assert.ok(layout.scrollWidth<=width+1,f.kind+' '+theme+' '+language+' '+width+' horizontal overflow '+JSON.stringify(layout.overflow));
            assert.ok(layout.root.x>=-1&&layout.root.right<=width+1,theme+' root overflow');
            assert.equal(layout.missingArt,0,theme+' missing art');
            if(shop){
                assert.equal(layout.overlaps,0,theme+' '+width+' overlapping nodes');
                assert.ok(layout.buttons.every(b=>b.w>=44&&b.h>=44),theme+' tiny map button');
            }else{
                assert.equal(layout.count,25);assert.equal(layout.buttons.length,5);
            }
        }
        assert.deepEqual(issues,[],theme+' uncaught browser errors');
        out.push({case:'controlled '+f.kind+' '+theme,language,viewports:sizes.length,ok:true});
        if(shop&&phase===1){
            await vp.setViewportSize({width:390,height:844});
            // Test real keyboard close / focus return, then reopen the lazy Atlas.
            await vp.locator('#atlas-title').focus();
            await vp.keyboard.press('Escape');
            await vp.locator('.qdrop-next-phase').waitFor();
            await vp.waitForFunction(()=>document.activeElement?.classList.contains('qdrop-next-phase'));
            await vp.keyboard.press('Enter');
            await vp.locator('[data-atlas=true]').waitFor();
            if(language==='it'){
                const samples=[];
                for(let i=0;i<20;i++){
                    await vp.locator('#atlas-title').focus();await vp.keyboard.press('Escape');
                    await vp.locator('.qdrop-next-phase').waitFor();
                    await vp.evaluate(()=>{
                        window.qaAtlasMountMs=null;
                        const button=document.querySelector('.qdrop-next-phase');
                        button.addEventListener('click',()=>{
                            const start=performance.now();
                            const watcher=new MutationObserver(()=>{
                                if(document.querySelector('[data-atlas=true]')){window.qaAtlasMountMs=performance.now()-start;watcher.disconnect();}
                            });
                            watcher.observe(document.body,{childList:true,subtree:true});
                        },{once:true});
                    });
                    await vp.locator('.qdrop-next-phase').click();
                    await vp.waitForFunction(()=>window.qaAtlasMountMs!==null);
                    samples.push(await vp.evaluate(()=>window.qaAtlasMountMs));
                }
                samples.sort((a,b)=>a-b);
                out.push({case:'warm Atlas DOM mount, CI desktop Chromium only',samples,p95Ms:samples[Math.ceil(samples.length*.95)-1]});
            }
            // EN fixture exercises the 110ms turbo presentation; IT exercises
            // the 80ms reduced-motion/VFX-off path. No changed rule or RNG.
            if(language==='en'){
                await vp.emulateMedia({reducedMotion:'no-preference'});
                await vp.evaluate(()=>{const s=JSON.parse(localStorage.getItem('qdrop_settings_save'));localStorage.setItem('qdrop_settings_save',JSON.stringify({...s,vfxEnabled:true,turboMode:true}));});
                await resume(vp);await vp.locator('.qdrop-next-phase').click();await vp.locator('[data-atlas=true]').waitFor();
            }
            await vp.evaluate(()=>{
                window.qaJumpDurations=[];
                const observer=new MutationObserver(()=>{
                    const el=document.querySelector('[data-expedition-jump]');
                    if(el&&!window.qaJumpDurations.includes(el.dataset.duration))window.qaJumpDurations.push(el.dataset.duration);
                });
                observer.observe(document.body,{childList:true,subtree:true});
            });
            await vp.locator('[data-route-type=transit]').click();
            await vp.locator('[data-confirm-route]').click();
            await waitStable(vp,'phase',2);
            assert.deepEqual(await vp.evaluate(()=>window.qaJumpDurations),language==='en'?['110']:[]);
            assert.equal((await read(vp)).targetScore,2000);
            out.push({case:language==='en'?'turbo 110ms cinematic':'reduced-motion/VFX-off no cinematic',ok:true});
        }
        assert.deepEqual(issues,[],theme+' '+language+' uncaught browser errors');
        await vp.close();
    }
}finally{
    await mkdir('expedition-screenshots',{recursive:true});
    await writeFile('expedition-screenshots/provider-results.json',JSON.stringify(out,null,2));
    await browser?.close();server.kill();
}
