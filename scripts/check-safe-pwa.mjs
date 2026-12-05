import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile,mkdir,writeFile } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
import { chromium } from 'playwright';

const base='/q-drop/',origin='http://127.0.0.1:4178',url=origin+base;
let release='dist',browser,context;
const results=[];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.mp3':'audio/mpeg','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
    try{
        const pathname=new URL(req.url,origin).pathname;
        // An observer outside the PWA scope can watch activation without
        // itself being a client of either release.
        if(pathname==='/monitor'){res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end('<!doctype html><title>Worker monitor</title>');return;}
        if(!pathname.startsWith(base)){res.writeHead(404);res.end();return;}
        const root=resolve(release),relative=decodeURIComponent(pathname.slice(base.length))||'index.html',file=resolve(root,relative);
        if(!file.startsWith(root+sep)){res.writeHead(404);res.end();return;}
        const data=await readFile(file);
        res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
    }catch{res.writeHead(404);res.end();}
});
const snapshot=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_active_run')));
const raw=page=>page.evaluate(()=>localStorage.getItem('qdrop_active_run'));
async function stable(page,phase,state){
    await page.waitForFunction(({phase,state})=>{
        const s=JSON.parse(localStorage.getItem('qdrop_active_run')||'null');
        return s?.runRoute?.mode==='expedition'&&s.phase===phase&&s.gameState===state&&!s.runRoute.pendingIntent&&s.phaseJournal.receipt===null;
    },{phase,state},{timeout:20000});
}
const resume=async page=>page.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(4178,'127.0.0.1',ok);});
    await mkdir('pwa-qa',{recursive:true});
    browser=await chromium.launch();
    context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'allow'});
    await context.addInitScript(()=>{
        if(!location.pathname.startsWith('/q-drop/'))return;
        if(!localStorage.getItem('qdrop_meta_save'))localStorage.setItem('qdrop_meta_save',JSON.stringify({hasSeenTutorial:true,quantumFragments:100}));
        if(!localStorage.getItem('qdrop_settings_save'))localStorage.setItem('qdrop_settings_save',JSON.stringify({language:'it',masterVolume:0,vfxEnabled:false,turboMode:true}));
    });
    const first=await context.newPage();
    const errors=[];
    first.on('pageerror',e=>errors.push(e.message));
    await first.goto(url);
    await first.evaluate(()=>navigator.serviceWorker.ready);
    await first.reload();
    await first.waitForFunction(()=>navigator.serviceWorker.controller!==null);
    assert.match(await first.locator('.qdrop-build-id').textContent(),/pwa-A/);
    await first.getByRole('button',{name:'Seed',exact:true}).click();
    await first.locator('.qdrop-seed-form input').fill('QDR2|core_standard:equilibrium|PWA-QA');
    await first.locator('.qdrop-seed-form button[type=submit]').click();
    await stable(first,1,'playing');
    // Controlled near-clear board, real launch, real engine settlement.
    await first.evaluate(()=>{
        const s=JSON.parse(localStorage.getItem('qdrop_active_run'));
        Object.assign(s,{score:999,movesLeft:10,boardAngle:0,nextPiece:1,blocks:[{id:'pwa-a',r:4,c:0,val:1},{id:'pwa-b',r:4,c:1,val:1}]});
        localStorage.setItem('qdrop_active_run',JSON.stringify(s));
    });
    await first.reload();await resume(first);
    await first.locator('.qdrop-launch-key.drop-col-2').click();
    await stable(first,1,'shop');
    const before=await raw(first);

    const other=await context.newPage();other.on('pageerror',e=>errors.push(e.message));
    await other.goto(url);
    assert.match(await other.locator('.qdrop-build-id').textContent(),/pwa-A/);
    const observer=await context.newPage();await observer.goto(origin+'/monitor');
    assert.equal(await observer.evaluate(()=>navigator.serviceWorker.controller),null);
    for(const page of [first,other]){
        await page.evaluate(()=>{
            window.qaControllerChanges=0;
            navigator.serviceWorker.addEventListener('controllerchange',()=>window.qaControllerChanges++);
            window.qaPageInstance=crypto.randomUUID();
        });
    }
    const originalInstance=await first.evaluate(()=>window.qaPageInstance);
    // Only the second release is now available from the server. Old hashed
    // chunks must be served by the active worker until all old clients close.
    release='dist-pwa-b';
    await other.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration('/q-drop/');await r.update();});
    await other.waitForFunction(async()=>Boolean((await navigator.serviceWorker.getRegistration('/q-drop/'))?.waiting),{},{timeout:30000});
    await other.locator('[data-update-ready=true]').waitFor();
    assert.equal(await first.evaluate(()=>window.qaPageInstance),originalInstance);
    assert.equal(await raw(first),before,'update installation must not change active save bytes');
    assert.equal(await first.evaluate(()=>window.qaControllerChanges),0);
    assert.equal(await other.evaluate(()=>window.qaControllerChanges),0);
    await other.locator('[data-update-ready=true]').click();
    await other.getByRole('button',{name:'Dati',exact:true}).click();
    await other.locator('[data-pwa-status=waiting]').waitFor();
    await other.screenshot({path:'pwa-qa/update-waiting.png'});
    results.push({case:'two active clients: new release waits, no reload/controller change/save mutation',ok:true});

    // Atlas is lazy and was not opened before switching releases. Confirm
    // that the old version can still complete this action entirely offline.
    await context.setOffline(true);
    await first.locator('.qdrop-next-phase').click();
    await first.locator('[data-atlas=true]').waitFor();
    await first.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode()));});
    await first.screenshot({path:'pwa-qa/old-release-offline-atlas.png'});
    await first.locator('[data-route-type=transit]').click();
    await first.locator('[data-confirm-route]').click();
    await stable(first,2,'playing');
    const completed=await snapshot(first);
    assert.equal(completed.targetScore,2000);assert.equal(completed.runRoute.history.length,1);
    assert.equal(await first.evaluate(()=>window.qaPageInstance),originalInstance);
    results.push({case:'old release loads previously unopened lazy map offline and commits valid next phase',ok:true});
    await context.setOffline(false);
    await first.close();
    assert.ok(await observer.evaluate(async()=>Boolean((await navigator.serviceWorker.getRegistration('/q-drop/'))?.waiting)),'second client still prevents activation');
    await other.close();
    await observer.waitForFunction(async()=>{
        const r=await navigator.serviceWorker.getRegistration('/q-drop/');
        return r?.active?.state==='activated'&&!r.waiting&&!r.installing;
    },{},{timeout:30000});
    const updated=await context.newPage();updated.on('pageerror',e=>errors.push(e.message));
    await updated.goto(url);
    assert.match(await updated.locator('.qdrop-build-id').textContent(),/pwa-B/);
    await resume(updated);await stable(updated,2,'playing');
    const resumed=await snapshot(updated);
    assert.equal(resumed.runRoute.runId,completed.runRoute.runId);
    assert.equal(resumed.rngState,completed.rngState);
    assert.equal(resumed.gold,completed.gold);
    assert.equal(resumed.score,completed.score);
    assert.deepEqual(resumed.blocks,completed.blocks);
    results.push({case:'update activates after final old window closes; release B resumes the same board, RNG and wallet',ok:true});

    // Two tabs open the same run. A committed write by one client must cause
    // the other to fail closed, rather than replaying a stale turn.
    const competing=await context.newPage();competing.on('pageerror',e=>errors.push(e.message));
    await competing.goto(url);await resume(competing);
    await competing.locator('.qdrop-launch-rail').waitFor();
    const initialSequence=(await snapshot(competing)).phaseJournal.sequence;
    await competing.locator('.qdrop-launch-key:not([disabled])').first().click();
    await competing.waitForFunction(sequence=>{
        const s=JSON.parse(localStorage.getItem('qdrop_active_run')||'null');
        return s?.phaseJournal?.sequence>sequence&&!s.phaseJournal.receipt;
    },initialSequence,{timeout:20000});
    await updated.locator('[data-recovery-required=true]').waitFor({timeout:20000});
    const latest=await raw(competing);
    assert.equal(await raw(updated),latest);
    await updated.screenshot({path:'pwa-qa/stale-tab-protected.png'});
    results.push({case:'stale Expedition client blocked after another tab commits; newer bytes preserved',ok:true});
    await updated.close();await competing.close();
    await context.setOffline(true);
    const offline=await context.newPage();offline.on('pageerror',e=>errors.push(e.message));
    await offline.goto(url);
    assert.match(await offline.locator('.qdrop-build-id').textContent(),/pwa-B/);
    await resume(offline);
    await offline.locator('.qdrop-launch-rail').waitFor();
    assert.equal((await snapshot(offline)).runRoute.runId,completed.runRoute.runId);
    assert.deepEqual(errors,[]);
    results.push({case:'new release resumes offline without uncaught errors',ok:true});
    await offline.screenshot({path:'pwa-qa/release-b-offline.png'});
}catch(error){results.push({ok:false,error:String(error),stack:error.stack});throw error;}
finally{
    await mkdir('pwa-qa',{recursive:true});
    await writeFile('pwa-qa/results.json',JSON.stringify(results,null,2));
    await browser?.close();
    await new Promise(ok=>server.close(ok));
}
