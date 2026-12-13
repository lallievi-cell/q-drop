import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';

const base='/q-drop/',origin='http://127.0.0.1:4189',url=origin+base;
const legacyKey='qdrop_active_run',reactorKey='qdrop_reactor_v5_draft_m1',profileKey='qdrop_meta_save';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.ico':'image/x-icon'};
let release='dist-pwa-classic',browser,context;
const results=[],errors=[];
const server=createServer(async(req,res)=>{
    try{
        const pathname=new URL(req.url,origin).pathname;
        if(pathname==='/monitor'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><title>Worker monitor</title>');return;}
        if(!pathname.startsWith(base)){res.writeHead(404);res.end();return;}
        const root=resolve(release),file=resolve(root,decodeURIComponent(pathname.slice(base.length))||'index.html');
        if(!file.startsWith(root+sep)){res.writeHead(404);res.end();return;}
        const data=await readFile(file);
        res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
    }catch{res.writeHead(404);res.end();}
});
const raw=(page,key)=>page.evaluate(k=>localStorage.getItem(k),key);
const newPage=async()=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));return p;};
// Poll resolved values explicitly: an async waitForFunction predicate can
// complete on the Promise itself before the registration state is true.
async function pollWorker(page,phase){
    const until=Date.now()+30000;
    while(Date.now()<until){
        const ready=await page.evaluate(async phase=>{
            const r=await navigator.serviceWorker.getRegistration('/q-drop/');
            if(phase==='waiting')return Boolean(r?.waiting?.state==='installed');
            if(phase==='capture'){
                if(r?.waiting?.state!=='installed')return false;
                window.qaWaitingWorker=r.waiting;return true;
            }
            return Boolean(window.qaWaitingWorker?.state==='activated'&&r?.active?.state==='activated'&&!r.waiting&&!r.installing);
        },phase);
        if(ready===true)return;
        await new Promise(resolve=>setTimeout(resolve,100));
    }
    throw Error('Timed out waiting for service worker '+phase);
}
const waiting=page=>pollWorker(page,'waiting');
const captureWaiting=page=>pollWorker(page,'capture');
const activate=page=>pollWorker(page,'activated');
const checkUpdate=page=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/q-drop/');await r.update();});
const watch=page=>page.evaluate(()=>{window.qaChanges=0;window.qaInstance=crypto.randomUUID();navigator.serviceWorker.addEventListener('controllerchange',()=>window.qaChanges++);return window.qaInstance;});
const stableReactor=(p,rev)=>p.waitForFunction(({key,rev})=>{const s=JSON.parse(localStorage.getItem(key)||'null');return s&&s.revision>rev&&s.pending===null;},{key:reactorKey,rev},{timeout:20000});
const launch=async p=>{const revision=JSON.parse(await raw(p,reactorKey)).revision;await p.locator('[data-rx-lane]:not(:disabled)').first().click();await stableReactor(p,revision);};
const resume=async p=>{await p.locator('[data-rx-resume]').click();await p.locator('[data-rx-board]').waitFor();};
const checkEA=async(p,id)=>{const a=p.locator('[data-rx-early-access=true]');await a.waitFor();assert.equal(await a.getAttribute('data-rx-campaign-length'),'14');assert.equal(await a.getAttribute('data-rx-build'),id);};
try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(4189,'127.0.0.1',ok);});
    browser=await chromium.launch();
    context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'allow'});
    await context.addInitScript(()=>{
        if(!location.pathname.startsWith('/q-drop/'))return;
        if(!localStorage.getItem('qdrop_meta_save'))localStorage.setItem('qdrop_meta_save',JSON.stringify({hasSeenTutorial:true,quantumFragments:100}));
        if(!localStorage.getItem('qdrop_settings_save'))localStorage.setItem('qdrop_settings_save',JSON.stringify({language:'it',masterVolume:0,vfxEnabled:false,turboMode:true}));
    });
    const first=await newPage();await first.goto(url);
    await first.evaluate(()=>navigator.serviceWorker.ready);await first.reload();
    await first.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    assert.match(await first.locator('.qdrop-build-id').textContent(),/pwa-old/);
    await first.getByRole('button',{name:'Seed',exact:true}).click();
    await first.locator('.qdrop-seed-form input').fill('QDR2|core_standard:equilibrium|PWA-V2-QA');
    await first.locator('.qdrop-seed-form button[type=submit]').click();
    await first.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('qdrop_active_run')||'null');return s?.runRoute?.mode==='expedition'&&s.phase===1&&s.gameState==='playing'&&!s.runRoute.pendingIntent&&s.phaseJournal.receipt===null;});
    const oldRun=await raw(first,legacyKey),oldProfile=await raw(first,profileKey),instance=await watch(first);
    const observer=await newPage();await observer.goto(origin+'/monitor');
    assert.equal(await observer.evaluate(()=>navigator.serviceWorker.controller),null);
    release='dist-pwa-reactor';
    await checkUpdate(first);await waiting(first);await captureWaiting(observer);
    assert.equal(await first.evaluate(()=>window.qaInstance),instance);
    assert.equal(await first.evaluate(()=>window.qaChanges),0);
    assert.equal(await raw(first,legacyKey),oldRun);
    await first.close();await activate(observer);
    const ea=await newPage();await ea.goto(url);await checkEA(ea,'pwa-new');
    assert.equal(await raw(ea,legacyKey),oldRun);assert.equal(await raw(ea,profileKey),oldProfile);
    await mkdir('reactor-pwa-qa',{recursive:true});
    let firstDeparture=true;
    for(const viewport of [{width:320,height:640},{width:360,height:740},{width:390,height:844}]){
        await ea.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await ea.locator('.rx-app').getAttribute('lang')!==lang)await ea.getByRole('button',{name:'Language',exact:true}).click();
            const station=ea.locator('[data-rx-station]');await station.waitFor();
            const primary=await ea.locator('[data-rx-home-primary]').boundingBox();
            assert.ok(primary&&primary.y>=0&&primary.y+primary.height<=viewport.height,'station CTA outside viewport');
            assert.equal(await raw(ea,reactorKey),null);
            await ea.screenshot({path:'reactor-pwa-qa/station-'+viewport.width+'-'+lang+'.png'});
            await ea.locator('[data-rx-home-primary]').click();
            if(firstDeparture){
                await ea.locator('[data-rx-story=intro-lume]').waitFor();
                await ea.locator('[data-rx-story-skip]').click();
                await ea.locator('[data-rx-research-start]').waitFor();
                assert.equal(JSON.parse(await raw(ea,'qdrop_genesis_story_v1')).intro,'skipped');
                assert.equal(await raw(ea,legacyKey),oldRun);
                assert.equal(await raw(ea,profileKey),oldProfile);
                assert.equal(await raw(ea,reactorKey),null);
                firstDeparture=false;
            }
            const start=await ea.locator('[data-rx-research-start]').boundingBox();
            assert.ok(start&&start.y>=0&&start.y+start.height<=viewport.height,'primary action outside viewport: '+viewport.width+' '+lang);
            assert.equal(await ea.locator('select:visible').count(),0);
            assert.ok(await ea.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
            const core=ea.locator('[data-rx-choice=configuration]');
            await core.click();
            const sheet=ea.locator('dialog[open]');
            await sheet.waitFor();
            assert.equal(await sheet.locator('[data-rx-choice-option]').count(),18);
            assert.ok(await sheet.locator('[data-locked=true]:disabled').count()>0);
            await ea.screenshot({path:'reactor-pwa-qa/core-'+viewport.width+'-'+lang+'.png'});
            await ea.keyboard.press('Escape');
            await sheet.waitFor({state:'hidden'});
            await ea.locator('[data-rx-choice=preparation]').click();
            await sheet.waitFor();
            await sheet.locator('[data-rx-choice-option=none]').click();
            await sheet.waitFor({state:'hidden'});
            await ea.screenshot({path:'reactor-pwa-qa/preparation-'+viewport.width+'-'+lang+'.png'});
            await ea.locator('[data-rx-station-back]').click();
        }
    }
    await ea.setViewportSize({width:390,height:844});
    await ea.getByRole('button',{name:'Language',exact:true}).click();
    results.push({case:'public preflight CTA in viewport at three phone sizes in IT/EN; illustrated dialogs, locked choices and Escape',ok:true});
    await ea.locator('[data-rx-home-primary]').click();await ea.locator('[data-rx-research-start]').click();await ea.locator('[data-rx-board]').waitFor();
    await launch(ea);
    const saved=await raw(ea,reactorKey);
    assert.equal(JSON.parse(saved).encounter.contract.campaignId,'reactor-p14-ascent-e-v1');
    assert.equal(await raw(ea,legacyKey),oldRun);assert.equal(await raw(ea,profileKey),oldProfile);
    results.push({case:'Classic-default to V2-default worker upgrade preserves legacy run and profile; real V2 launch uses isolated journal',ok:true});
    const other=await newPage();await other.goto(url);await checkEA(other,'pwa-new');
    const eaInstance=await watch(ea),otherInstance=await watch(other);
    release='dist-pwa-reactor-next';
    await checkUpdate(other);await waiting(other);await captureWaiting(observer);
    assert.equal(await ea.evaluate(()=>window.qaInstance),eaInstance);
    assert.equal(await other.evaluate(()=>window.qaInstance),otherInstance);
    assert.equal(await ea.evaluate(()=>window.qaChanges),0);
    assert.equal(await other.evaluate(()=>window.qaChanges),0);
    assert.equal(await raw(ea,reactorKey),saved);
    // Keep playing with the old worker while only the new build is hosted.
    await context.setOffline(true);await launch(ea);
    const progressed=await raw(ea,reactorKey);assert.notEqual(progressed,saved);
    assert.equal(await raw(ea,legacyKey),oldRun);assert.equal(await raw(ea,profileKey),oldProfile);
    await context.setOffline(false);await ea.close();
    assert.ok(await observer.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration('/q-drop/'))?.waiting)));
    await other.close();await activate(observer);
    const next=await newPage();await next.goto(url);await checkEA(next,'pwa-end');
    await next.locator('[data-rx-station-action=resume]').waitFor();
    const protectedBytes=()=>next.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort(([a],[b])=>a.localeCompare(b))));
    const beforeInspection=await protectedBytes();
    await next.locator('[data-rx-story-open]').click();await next.locator('[data-rx-story-journal]').waitFor();
    assert.equal(await next.locator('[data-rx-story-new]').count(),0,'active expedition must not expose new story beats');
    await next.locator('[data-rx-story-replay]').click();await next.locator('[data-rx-story=intro-lume]').waitFor();
    await next.locator('.genesis-story-frame > img').evaluate(img=>img.decode());
    await next.locator('[data-rx-story-leave]').click();await next.locator('[data-rx-story-journal]').waitFor();
    await next.locator('[data-rx-station-back]').click();await next.locator('[data-rx-station-action=resume]').waitFor();
    await next.locator('[data-rx-station-training]').click();await next.locator('[data-rx-training=launch]').waitFor();
    await next.locator('[data-rx-training-skip]').click();await next.locator('[data-rx-station-action=resume]').waitFor();
    assert.equal(await protectedBytes(),beforeInspection,'inspection/replay/practice changed persisted data');
    assert.equal(await raw(next,reactorKey),progressed);
    results.push({case:'published EA.8 active expedition survives EA.9 journal, unacknowledged prologue replay and optional practice byte-for-byte',ok:true});
    await resume(next);
    assert.equal(await raw(next,reactorKey),progressed);
    assert.equal(await raw(next,legacyKey),oldRun);assert.equal(await raw(next,profileKey),oldProfile);
    results.push({case:'V2 to V2 worker upgrade waits for both old clients, accepts offline launch, restores exact committed bytes',ok:true});
    // Cached V2 assets and both navigation modes must work without network.
    await next.close();await context.setOffline(true);
    const offline=await newPage();await offline.goto(url);await checkEA(offline,'pwa-end');
    await offline.locator('[data-rx-station-action=resume]').waitFor();
    await offline.locator('[data-rx-story-open]').click();await offline.locator('[data-rx-story-journal]').waitFor();
    await offline.locator('[data-rx-story-replay]').click();await offline.locator('[data-rx-story=intro-lume]').waitFor();
    const decoded=await offline.locator('.genesis-story-frame > img').evaluate(async img=>{await img.decode();return img.naturalWidth;});
    assert.ok(decoded>0,'offline prologue art unavailable');
    await offline.locator('[data-rx-story-leave]').click();await offline.locator('[data-rx-station-back]').click();
    assert.equal(await raw(offline,reactorKey),progressed);
    results.push({case:'cached EA.9 narrative and art available offline without altering active EA.8 expedition',ok:true});
    await resume(offline);
    assert.equal(await raw(offline,reactorKey),progressed);
    await offline.locator('[data-rx-classic-link]').click();await offline.locator('.qdrop-menu').waitFor();
    assert.equal(await raw(offline,reactorKey),progressed);assert.equal(await raw(offline,legacyKey),oldRun);
    await offline.locator('[data-qdrop-v2-link]').click();await resume(offline);
    assert.equal(await raw(offline,reactorKey),progressed);
    assert.deepEqual(errors,[]);
    results.push({case:'offline new release resumes V2 and round-trips Classic without overwriting either run',ok:true});
}catch(error){
    const pages=[];
    for(const p of context?.pages()??[]){
        try{pages.push(await p.evaluate(async()=>({url:location.href,text:document.body.innerText.slice(0,800),scripts:[...document.scripts].map(x=>x.src).filter(Boolean),worker:navigator.serviceWorker.controller?.scriptURL,registrations:(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,active:r.active?.state,waiting:r.waiting?.state,installing:r.installing?.state}))})));}catch{/* preserve original failure */}
    }
    console.error('PWA diagnostic',JSON.stringify({errors,pages}));
    results.push({ok:false,error:String(error),stack:error.stack,errors,pages});throw error;
}
finally{
    await mkdir('reactor-pwa-qa',{recursive:true});
    await writeFile('reactor-pwa-qa/results.json',JSON.stringify(results,null,2));
    await browser?.close();await new Promise(ok=>server.close(ok));
}
