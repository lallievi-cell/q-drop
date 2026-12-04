import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
// This browser-level test uses only real clicks after seeding an unlocked test profile.
// Every phase-one board is naturally generated; fixture-only checks are labeled separately.
const families={
    core_standard:['synthesis','resonance'],core_caliber:['frequency','compression'],
    core_cartographer:['geometer','explorer'],core_heavy:['recycler','titan'],
    core_chaotic:['inversion','pendulum'],core_greedy:['investor','transmuter']
};
const metrics=['fusions','precisionFusions','beaconCaptures','wallsDestroyed','productiveRotations','validPurchases'];
const cores=Object.keys(families);
const readActive=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_active_run')));
async function newVariant(browser,url,core,name){
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const mastery=Object.fromEntries(cores.map((id,i)=>[id,{bestPhase:6,lifetime:{[metrics[i]]:1000},tier3:true,claimedRewards:[]}]));
    await page.addInitScript(({cores,mastery})=>{
        if(sessionStorage.getItem('variant-fixture'))return;
        sessionStorage.setItem('variant-fixture','1');
        localStorage.setItem('qdrop_meta_save',JSON.stringify({selectedCore:'core_standard',hasSeenTutorial:true,unlockedCores:cores,coreMastery:{version:1,cores:mastery,receipts:{}}}));
        localStorage.setItem('qdrop_settings_save',JSON.stringify({language:'it',masterVolume:0,turboMode:true,vfxEnabled:false}));
    },{cores,mastery});
    await page.goto(url);
    await page.getByRole('button',{name:'Seed',exact:true}).click();
    await page.locator('.qdrop-seed-form input').fill('QDR1|'+core+':'+name+'|BROWSER-V1');
    const submit=page.locator('.qdrop-seed-form button[type=submit]');
    assert.equal(await submit.isEnabled(),true,core+':'+name+' fixture unlock');
    await submit.click();
    await page.waitForFunction(id=>JSON.parse(localStorage.getItem('qdrop_active_run'))?.runLoadout?.configurationId===id,core+':'+name);
    return {page,errors,id:core+':'+name};
}
async function resume(page){
    await page.reload();
    await page.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
    await page.locator('.qdrop-launch-rail').waitFor();
}
async function launch(page,lane){
    const before=await readActive(page);
    await page.locator('.qdrop-launch-key.drop-col-'+lane).click();
    await page.waitForFunction(n=>{
        const state=JSON.parse(localStorage.getItem('qdrop_active_run'));
        return Boolean(document.querySelector('#qdrop-result-title'))||state?.gameState==='shop'||state?.moveCounter>n;
    },before.moveCounter,{timeout:15000});
    return readActive(page);
}
// Small visible-board heuristic, no future RNG or internal action calls.
function laneValue(state,lane,beacon){
    const angle=((state.boardAngle%360)+360)%360;
    const vectors={0:[-1,lane,1,0],90:[4-lane,-1,0,1],180:[5,4-lane,-1,0],270:[lane,5,0,-1]};
    let [r,c,dr,dc]=vectors[angle]||vectors[0];
    const blocks=state.blocks.filter(b=>!b.isDestroyed),has=(rr,cc)=>blocks.some(b=>b.r===rr&&b.c===cc);
    let distance=0;
    while(r+dr>=0&&r+dr<5&&c+dc>=0&&c+dc<5&&!has(r+dr,c+dc)){r+=dr;c+=dc;distance++;}
    const same=blocks.filter(b=>b.val===state.nextPiece&&Math.abs(b.r-r)+Math.abs(b.c-c)===1).length;
    const wall=blocks.some(b=>b.val<0&&b.r===r+dr&&b.c===c+dc);
    const id=state.runLoadout.configurationId;
    return same*12+distance+(beacon?9:0)+(id.endsWith(':titan')&&wall?15:0)-Math.abs(lane-2)*.1;
}
async function fixture(page,patch){
    await page.evaluate(p=>{
        const s=JSON.parse(localStorage.getItem('qdrop_active_run'));
        Object.assign(s,p);
        localStorage.setItem('qdrop_active_run',JSON.stringify(s));
    },patch);
    await resume(page);
}
function invariant(s,id){
    assert.equal(s.runLoadout.configurationId,id);
    assert.ok(s.movesLeft>=0&&s.movesLeft<=s.baseMoves,id+' move budget');
    assert.ok(Number.isFinite(s.score)&&s.gold>=0,id+' score/gold');
    const live=s.blocks.filter(b=>!b.isDestroyed);
    assert.equal(new Set(live.map(b=>b.r+':'+b.c)).size,live.length,id+' duplicate cell');
    assert.ok(live.every(b=>b.r>=0&&b.r<5&&b.c>=0&&b.c<5&&b.val<=10),id+' invalid block');
}
export async function checkConfigurationPlay(browser,url){
    await mkdir('home-screenshots',{recursive:true});
    const results=[];
    for(const [core,names] of Object.entries(families))for(const name of names){
        const {page,errors,id}=await newVariant(browser,url,core,name);
        try{
            const initial=await readActive(page);
            const firstWalls=initial.blocks.filter(b=>b.val<0).length;
            assert.equal(firstWalls,name==='recycler'?1:name==='titan'?2:0,id+' starting walls');
            const beforeId=initial.masteryRun.runId;
            let shots=0,resumed=false,end='playing';
            for(;shots<40;shots++){
                const s=await readActive(page);
                if(await page.locator('#qdrop-result-title').isVisible()){end='gameover';break;}
                if(s?.gameState==='shop'){end='shop';break;}
                assert.ok(s,id+' missing active snapshot');invariant(s,id);
                await page.waitForFunction(()=>document.querySelector('.qdrop-launch-key:not([disabled])')||document.querySelector('#qdrop-result-title')||document.querySelector('.qdrop-shop'),null,{timeout:15000});
                if(await page.locator('#qdrop-result-title').isVisible()){end='gameover';break;}
                if(await page.locator('.qdrop-shop').isVisible()){end='shop';break;}
                const choices=await page.locator('.qdrop-launch-key:not([disabled])').evaluateAll(nodes=>nodes.map(el=>({lane:Number(el.className.match(/drop-col-(\d)/)[1]),beacon:el.dataset.signal==='beacon'})));
                assert.ok(choices.length,id+' no launch available');
                choices.sort((a,b)=>laneValue(s,b.lane,b.beacon)-laneValue(s,a.lane,a.beacon));
                await launch(page,choices[0].lane);
                const after=await readActive(page);
                if(shots===2&&after?.gameState==='playing'&&!(await page.locator('#qdrop-result-title').isVisible())){
                    await resume(page);
                    const restored=await readActive(page);
                    assert.deepEqual(restored.runLoadout,after.runLoadout,id+' loadout after reload');
                    assert.equal(restored.rngState,after.rngState,id+' RNG after reload');
                    assert.equal(restored.masteryRun.runId,beforeId);
                    assert.deepEqual(restored.corePhaseState,after.corePhaseState,id+' phase counters after reload');
                    resumed=true;
                    if(name==='synthesis'){
                        // A production preview uses the installed PWA worker; confirm offline reload retains the run.
                        await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller),null,{timeout:30000});
                        await page.context().setOffline(true);
                        try{await resume(page);const offline=await readActive(page);assert.deepEqual(offline.runLoadout,after.runLoadout);assert.equal(offline.rngState,after.rngState);}
                        finally{await page.context().setOffline(false);}
                    }
                    await page.locator('[data-signal="configuration"]').waitFor();
                    await page.screenshot({path:'home-screenshots/play-'+core+'-'+name+'.png'});
                }
            }
            if(end==='playing'){
                const state=await readActive(page);
                if(state?.gameState==='shop')end='shop';
                else if(await page.locator('#qdrop-result-title').isVisible())end='gameover';
            }
            assert.notEqual(end,'playing',id+' phase did not reach natural terminal boundary');
            assert.ok(shots>0,id+' no accepted launch');
            assert.deepEqual(errors,[],id+' browser errors');
            results.push({id,shots,resumed,end});
            console.info('Natural phase-one browser run',id,shots,end,'resume',resumed);
        }finally{await page.close();}
    }
    // Real effects on controlled phase-one snapshots. These are not natural runs.
    for(const [core,name] of [['core_standard','synthesis'],['core_caliber','compression'],['core_cartographer','geometer'],['core_heavy','titan'],['core_chaotic','inversion'],['core_greedy','investor']]){
        const {page,errors,id}=await newVariant(browser,url,core,name);
        try{
            const simple={boardAngle:0,movesLeft:20,moveCounter:0,nextPiece:1,movesToGravityShift:5,gridHazards:[],activeAnomaly:null,score:0,targetScore:100000,activeRelics:[]};
            if(name==='synthesis'){
                await fixture(page,{...simple,blocks:[{id:'a',r:4,c:0,val:1},{id:'b',r:4,c:1,val:1},{id:'c',r:4,c:3,val:1}]});
                const s=await launch(page,2);assert.ok(s.corePhaseState.scoreBonus>0,id+' expected large merge bonus');
            }else if(name==='compression'){
                await fixture(page,{...simple,blocks:[{id:'a',r:4,c:0,val:4}],reservedPiece:4,navigation:{lastPrecision:-4,lastBeacon:-1,captures:0,lastBreach:-1}});
                await page.locator('.reserve-indicator').click();
                await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_active_run'))?.nextPiece===4);
                const s=await launch(page,1);assert.equal(s.navigation.lastPrecision,0,id+' precision cooldown committed');
            }else if(name==='geometer'){
                await fixture(page,{...simple,blocks:[],navigation:{lastPrecision:-3,lastBeacon:-1,captures:2,lastBreach:-1}});
                const key=page.locator('.qdrop-launch-key[data-signal="beacon"]:not([disabled])');
                const lane=await key.evaluate(el=>Number(el.className.match(/drop-col-(\d)/)[1]));
                const s=await launch(page,lane);assert.equal(s.corePhaseState.beaconRefunds,1);assert.equal(s.movesLeft,20);
            }else if(name==='titan'){
                await fixture(page,{...simple,blocks:[{id:'wall',r:4,c:1,val:-1}]});
                const s=await launch(page,1);assert.equal(s.corePhaseState.lastImpactCycle,0);assert.ok(!s.blocks.some(b=>b.id==='wall'&&!b.isDestroyed));
            }else if(name==='inversion'){
                await fixture(page,{...simple,blocks:[],movesToGravityShift:1,nextRotationDelta:180});
                const s=await launch(page,2);assert.equal(((s.boardAngle%360)+360)%360,180);
            }else{
                await fixture(page,{...simple,blocks:[{id:'a',r:4,c:0,val:1},{id:'b',r:4,c:1,val:1}],score:999,targetScore:1000,gold:200});
                const s=await launch(page,2);assert.equal(s.gameState,'shop');assert.equal(s.corePhaseState.interestAmount,30);
                const savedGold=s.gold;
                await page.reload();
                await page.locator('.qdrop-menu-actions[data-resume=true] .qdrop-play-button').first().click();
                await page.locator('.qdrop-shop').waitFor();
                assert.equal((await readActive(page)).gold,savedGold,id+' duplicate interest');
            }
            assert.deepEqual(errors,[],id+' controlled fixture errors');
            console.info('Controlled real-UI effect passed',id);
        }finally{await page.close();}
    }
    await writeFile('home-screenshots/config-play-results.json',JSON.stringify(results,null,2));
}
