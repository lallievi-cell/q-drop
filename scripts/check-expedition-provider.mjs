import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir,writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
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
    await page.locator('.qdrop-next-phase').click();
    await page.locator('[data-atlas-test=true]').waitFor();
    await page.screenshot({path:'expedition-screenshots/atlas-qa.png'});
    const node=page.locator('[data-route-type=transit]');
    await node.click();
    await page.locator('[data-confirm-route]').click();
    // Interrupt during the real 600ms opening transition, when intent is durable.
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_active_run'))?.runRoute?.pendingIntent,{},{timeout:10000});
    const pending=await read(page),beforeGold=pending.gold,beforeFragments=(await meta(page)).quantumFragments;
    await resume(page);
    await waitStable(page,'phase',2);
    const after=await read(page);
    assert.equal(after.runRoute.activeNode.type,'transit');assert.equal(after.targetScore,2000);
    assert.equal(after.baseMoves,24);assert.equal(after.runRoute.history.length,1);
    assert.ok(after.gold>=beforeGold);assert.ok((await meta(page)).quantumFragments>=beforeFragments);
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
    await waitStable(page,'phase',3);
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
}finally{
    await mkdir('expedition-screenshots',{recursive:true});
    await writeFile('expedition-screenshots/provider-results.json',JSON.stringify(out,null,2));
    await browser?.close();server.kill();
}
