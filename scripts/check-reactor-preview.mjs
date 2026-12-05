import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base='/'+(process.env.VITE_BASE_PATH||'/q-drop/').replace(/^\/+|\/+$/g,'')+'/';
const url='http://127.0.0.1:4189'+base+'?reactor=preview';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4189'],{stdio:'inherit'});
const key='qdrop_reactor_v5_draft_m1';
await mkdir('reactor-screenshots',{recursive:true});
let browser;
async function openPractice(page){const panel=page.locator('[data-rx-practice-disclosure]');await panel.waitFor({state:'visible'});if(await panel.getAttribute('open')===null)await panel.locator('summary').click();await panel.locator('#rx-seed').waitFor({state:'visible'});}
try{
    for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{/* startup */}await new Promise(r=>setTimeout(r,250));}
    browser=await chromium.launch();
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const app=page.locator('.rx-app');
    const screen=()=>app.getAttribute('data-rx-screen');
    const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
    const revision=()=>app.getAttribute('data-rx-revision');
    const saveShot=async(name)=>page.screenshot({path:'reactor-screenshots/'+name+'.png',fullPage:false});
    async function layout(name){
        const sizes=[[320,568],[360,640],[390,700],[390,844],[430,932],[844,390],[1280,800]];
        for(const [width,height] of sizes){
            await page.setViewportSize({width,height});
            for(const lang of ['it','en']){
                if(await app.getAttribute('lang')!==lang)await page.getByRole('button',{name:'Language',exact:true}).click();
                const metrics=await page.evaluate(()=>{
                    const a=document.querySelector('.rx-app'),board=document.querySelector('[data-rx-board]');
                    a.scrollTop=0;
                    const controls=[...a.querySelectorAll('button:not(:disabled),a,input')].filter(x=>!x.closest('[hidden]'));
                    return {overflow:a.scrollWidth-a.clientWidth,bodyOverflow:document.documentElement.scrollWidth-innerWidth,
                        board:board?{w:board.getBoundingClientRect().width,h:board.getBoundingClientRect().height}:null,
                        chassis:board?getComputedStyle(board.closest('.qdrop-board-bezel'),'::before').borderImageSource:null,
                        socket:board?getComputedStyle(board.querySelector('.qdrop-well')).backgroundImage:null,
                        workshop:a.querySelector('.qdrop-showcase-stage')?getComputedStyle(a.querySelector('.qdrop-showcase-stage')).backgroundImage:null,
                        hasRelicArt:Boolean(a.querySelector('.qdrop-exhibit-model .qdrop-relic-image img')),
                        atlas:Boolean(a.querySelector('.atlas-map .atlas-node-frame')),
                        visibleAtlas:Boolean(a.querySelector('.atlas-map')?.getBoundingClientRect().width),
                        visibleWorkshop:Boolean(a.querySelector('.qdrop-showcase-stage')?.getBoundingClientRect().width),

                        essential:[...a.querySelectorAll('[data-rx-board],[data-rx-lane],[data-rx-laser],[data-rx-joker],[data-rx-reserve],[data-rx-extract]')].map(x=>({name:x.className,top:x.getBoundingClientRect().top,bottom:x.getBoundingClientRect().bottom})),
                        clipped:controls.filter(x=>{const r=x.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5||r.width<1||r.height<1;}).map(x=>x.textContent)};
                });
                assert.ok(metrics.overflow<=1&&metrics.bodyOverflow<=1,JSON.stringify({name,width,height,lang,metrics}));
                assert.deepEqual(metrics.clipped,[],JSON.stringify({name,width,height,lang}));
                if(name==='shop'){assert.ok(metrics.workshop?.includes('orbital-workshop'),'Original workshop stage missing');assert.ok(metrics.hasRelicArt,'Original relic artwork missing');assert.ok(metrics.visibleWorkshop&&!metrics.visibleAtlas,'Workshop and Atlas must be distinct screens');}
                if(name==='atlas'){assert.ok(metrics.atlas&&metrics.visibleAtlas&&!metrics.visibleWorkshop,'Atlas visual system or screen isolation missing');}
                if(metrics.board){assert.ok(Math.abs(metrics.board.w-metrics.board.h)<1,'Board distorted');assert.ok(metrics.chassis?.includes('fracture-chassis'),'Original sector chassis missing');assert.ok(metrics.socket?.includes('socket'),'Original socket missing');
                    assert.ok(metrics.essential.every(x=>x.top>=-1&&x.bottom<=height+1),JSON.stringify({name,width,height,lang,essential:metrics.essential}));
                }
                await saveShot(name+'-'+width+'x'+height+'-'+lang);
            }
        }
        await page.setViewportSize({width:390,height:844});
        if(await app.getAttribute('lang')!=='it')await page.getByRole('button',{name:'Language',exact:true}).click();
    }
    await page.goto(url);await app.waitFor();
    assert.equal(await screen(),'start');await layout('start');
    assert.equal(await page.locator('[data-rx-practice-disclosure]').getAttribute('open'),null);
    assert.equal(await page.locator('[data-rx-mastery-disclosure]').getAttribute('open'),null);
    const launchBounds=await page.locator('[data-rx-research-start]').boundingBox();assert.ok(launchBounds&&launchBounds.y>=0&&launchBounds.y+launchBounds.height<=844,JSON.stringify(launchBounds));
    await page.locator('[data-rx-practice-disclosure] summary').click();await page.locator('#rx-seed').fill('practice-check');assert.equal(await page.locator('[data-rx-run-type]').getAttribute('data-rx-run-type'),'practice');await page.locator('#rx-seed').fill('');assert.equal(await page.locator('[data-rx-run-type]').getAttribute('data-rx-run-type'),'random');await page.locator('[data-rx-practice-disclosure] summary').click();
    await openPractice(page);await page.locator('#rx-seed').fill('expedition-1');
    await openPractice(page);await page.locator('[data-rx-start]').click();
    await page.locator('[data-rx-board]').waitFor();
    await layout('arena');
    // Actual user actions, not injected snapshots. Bot uses only visible
    // visual-grid cell values, next piece and enabled lanes.
    const choose=()=>page.evaluate(()=>{
        const cells=[...document.querySelectorAll('[data-rx-cell]')].map(e=>e.dataset.value===''?null:Number(e.dataset.value));
        const value=Number(document.querySelector('[data-rx-next]').dataset.rxNext);
        return [...document.querySelectorAll('[data-rx-lane]:not(:disabled)')].map(e=>{
            const c=Number(e.dataset.rxLane);let r=-1;
            while(r<4&&cells[(r+1)*5+c]===null)r++;
            let same=0;
            for(const [dr,dc] of [[0,1],[0,-1],[1,0],[-1,0]])if(r+dr>=0&&r+dr<5&&c+dc>=0&&c+dc<5&&cells[(r+dr)*5+c+dc]===value)same++;
            return {c,utility:same*10+r+1};
        }).sort((a,b)=>b.utility-a.utility||a.c-b.c)[0]?.c;
    });
    let launched=0,shops=0,portalSeen=false,bought=0,bossSeen=false,feedbackSeen=0;
    for(let i=0;i<170;i++){
        const s=await screen();
        if(s==='recap')break;
        if(s==='draft'){
            await layout('rare-draft');const before=await raw();await page.reload();await page.locator('[data-rx-resume]').click();assert.equal(await raw(),before);
            await page.locator('[data-rx-rare]').first().click();assert.equal(await screen(),'recap');continue;
        }
        if(s==='shop'){
            shops++;
            if(shops===1){await layout('shop');const before=await raw();await page.reload();await page.locator('[data-rx-resume]').click();assert.equal(await raw(),before);}
            const buy=page.locator('[data-rx-buy]:not(:disabled)').first();
            if(await buy.count()){await buy.click();bought++;}
            const shopRaw=await raw();await page.locator('[data-rx-open-atlas]').click();assert.equal(await screen(),'atlas');assert.equal(await raw(),shopRaw);
            if(shops===1){await layout('atlas');await page.locator('[data-rx-back-shop]').click();assert.equal(await screen(),'shop');assert.equal(await raw(),shopRaw);await page.locator('[data-rx-open-atlas]').click();}
            const route=shops===1?'transit':'kinetic';
            await page.locator('[data-rx-route="'+route+'"]').click();await page.locator('[data-rx-enter]').click();
            continue;
        }
        assert.equal(s,'playing');
        if(!bossSeen&&await app.getAttribute('data-rx-phase')==='3'){
            bossSeen=true;assert.equal(await app.getAttribute('data-rx-theme'),'kinetic');await layout('boss');
        }
        if(await page.locator('[data-rx-extract]').count()){
            if(!portalSeen){
                portalSeen=true;const panel=page.locator('[data-rx-portal]'),before=await raw(),e=JSON.parse(before).encounter;
                assert.equal(await panel.getAttribute('data-rx-portal-event'),'open');
                assert.equal(await panel.locator('[data-rx-portal-gap]').getAttribute('data-rx-portal-gap'),String(Math.max(0,e.portal.extraTarget-e.score)));
                assert.equal(await panel.locator('[data-rx-portal-launches]').getAttribute('data-rx-portal-launches'),String(4-e.portal.launchesUsed));
                assert.equal(await panel.locator('[data-rx-portal-gadgets]').getAttribute('data-rx-portal-gadgets'),String(2-e.portal.gadgetsUsed));
                await layout('portal');await page.reload();await page.locator('[data-rx-resume]').click();assert.equal(await raw(),before);
                assert.equal(await panel.getAttribute('data-rx-portal-event'),null);assert.equal(await panel.locator('[role=progressbar]').count(),1);
            }
            await page.locator('[data-rx-extract]').click();continue;
        }
        const lane=await choose();assert.notEqual(lane,undefined);
        const before=await revision();
        await page.locator('[data-rx-lane="'+lane+'"]').click();
        assert.notEqual(await revision(),before);launched++;
        if(await screen()==='playing'){
            const feedback=page.locator('.rx-action-readout [data-rx-feedback]');
            if(await feedback.count()){
                assert.equal(await feedback.getAttribute('data-rx-feedback'),await revision());feedbackSeen++;
            }
        }
        if(await screen()==='playing')assert.equal(await page.locator('.rx-action-readout [data-rx-feedback]').count(),1,'Missing committed feedback');
        if(launched===4){await saveShot('actual-four-launches-390x844-it');const saved=await raw();await page.reload();await page.locator('[data-rx-resume]').click();assert.equal(await raw(),saved);}
    }
    assert.equal(await screen(),'recap');assert.ok(launched>0&&shops===2&&portalSeen&&bought>0&&bossSeen&&feedbackSeen>0,{launched,shops,portalSeen,bought,bossSeen,feedbackSeen});
    await layout('recap');
    const result=JSON.parse(await raw());
    assert.equal(result.encounter.contract.phase,3,'Expected actual third encounter reached');
    assert.equal(result.encounter.status,'shop','Expected successful third extraction');
    assert.equal(result.market.filter(a=>a.kind==='claim-rare').length,1);
    assert.deepEqual(errors,[]);
    const classicKeys=await page.evaluate(k=>Object.keys(localStorage).filter(x=>x!==k),key);
    assert.deepEqual(classicKeys,[],'Preview must not touch the main profile');
    console.log('Reactor browser natural expedition:',JSON.stringify({launched,shops,bought,feedbackSeen,phase:result.encounter.contract.phase,score:result.encounter.score,status:result.encounter.status}));
    // Separate actual browser run: one persisted launch, one injected quota
    // failure between staging and settlement, then ordinary UI recovery.
    const faultContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const fault=await faultContext.newPage();
    await fault.goto(url);await openPractice(fault);await fault.locator('[data-rx-start]').click();
    const beforeHold=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await fault.locator('[data-rx-reserve]').click();
    const held=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(held.board.reservedPiece,beforeHold.board.nextPiece);
    assert.deepEqual(held.encounter.energy,beforeHold.encounter.energy);
    await fault.reload();await fault.locator('[data-rx-resume]').click();
    assert.equal(await fault.locator('[data-rx-reserve]').getAttribute('data-rx-reserve'),String(held.board.reservedPiece));
    await fault.keyboard.press('r');
    const swapped=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(swapped.board.nextPiece,held.board.reservedPiece);
    assert.equal(swapped.board.rngState,held.board.rngState);
    assert.deepEqual(swapped.encounter.energy,beforeHold.encounter.energy);

    await fault.locator('[data-rx-lane="2"]').click();
    const beforeFault=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await fault.evaluate(k=>{
        const real=Storage.prototype.setItem;let writes=0;
        Storage.prototype.setItem=function(name,value){
            if(name===k&&++writes===2){Storage.prototype.setItem=real;throw new DOMException('Test quota','QuotaExceededError');}
            return real.call(this,name,value);
        };
    },key);
    await fault.locator('[data-rx-lane="1"]').click();
    await fault.getByRole('alert').waitFor();
    const staged=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(staged.revision,beforeFault.revision);assert.equal(staged.pending.command.lane,1);
    assert.equal(await fault.locator('.rx-action-readout [data-rx-feedback]').count(),0);
    assert.equal(await fault.locator('[data-rx-lane]:not(:disabled)').count(),0);
    await fault.getByRole('button',{name:'Riprova il recupero'}).click();
    const recovered=await fault.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(recovered.revision,beforeFault.revision+1);assert.equal(recovered.pending,null);
    assert.equal(recovered.encounter.energy.spent,beforeFault.encounter.energy.spent+1);
    const stable=await fault.evaluate(k=>localStorage.getItem(k),key);
    await fault.reload();await fault.locator('[data-rx-resume]').click();
    assert.equal(await fault.evaluate(k=>localStorage.getItem(k),key),stable);
    assert.equal(await fault.locator('.rx-action-readout [data-rx-feedback]').count(),0);
    // Dedicated visual fixture, separate from the natural expedition above.
    // Uses a valid existing checkpoint and the same production renderer.
    const fieldFixture=JSON.parse(stable),fieldTypes=['hotzone','stasis','nebula','corrosive','blackhole','prism','repulsor','whitehole'];
    const free=Array.from({length:25},(_,i)=>({r:Math.floor(i/5),c:i%5})).filter(c=>!fieldFixture.board.blocks.some(b=>b.r===c.r&&b.c===c.c));
    fieldFixture.board.fields=fieldTypes.map((type,i)=>({type,...free[i]}));
    await fault.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture:fieldFixture});
    await fault.reload();await fault.locator('[data-rx-resume]').click();
    for(const type of fieldTypes){
        const cell=fault.locator('[data-rx-cell][data-field="'+type+'"]');assert.equal(await cell.count(),1);
        const art=cell.locator('.qdrop-floor-inlay img');await art.waitFor();await art.evaluate(img=>img.decode());
        assert.ok(await art.evaluate(img=>img.naturalWidth>0&&img.getBoundingClientRect().width>0),'Original field artwork missing: '+type);
        assert.ok((await cell.getAttribute('aria-label')).includes(' · '));
    }
    await fault.screenshot({path:'reactor-screenshots/original-field-inventory-fixture-390x844-it.png'});
    assert.equal(await fault.evaluate(k=>localStorage.getItem(k),key),JSON.stringify(fieldFixture));
    await faultContext.close();
    console.log('Reactor browser quota recovery and original field artwork fixture: exact stable reload, no duplicated feedback');
    const motionContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    const animated=await motionContext.newPage();const motionErrors=[];animated.on('pageerror',e=>motionErrors.push(e.message));
    await animated.goto(url);await openPractice(animated);await animated.locator('[data-rx-start]').click();
    // A real direct board tap, not a lane rail shortcut.
    await animated.locator('[data-rx-cell="2"]').click();
    await animated.locator('[data-rx-motion-stage="launch"]').waitFor({state:'visible'});
    const committed=await animated.evaluate(k=>localStorage.getItem(k),key);
    assert.equal(JSON.parse(committed).board.launchCount,1);
    assert.equal(await animated.locator('[data-rx-lane]:not(:disabled)').count(),0);
    await animated.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    assert.equal(await animated.evaluate(k=>localStorage.getItem(k),key),committed);
    assert.equal(await animated.locator('[data-rx-cell][data-impact]').count(),0,'No duplicate final-board launch pulse');
    await animated.keyboard.press('2');
    await animated.locator('[data-rx-motion-stage]').waitFor({state:'visible'});
    await animated.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    assert.equal(await animated.evaluate(k=>JSON.parse(localStorage.getItem(k)).board.launchCount,key),2);
    // Session motion switch and sound opt-in cannot mutate the run.
    const stableMotion=await animated.evaluate(k=>localStorage.getItem(k),key);
    await animated.locator('[data-rx-motion-mode]').click();await animated.locator('[data-rx-motion-mode]').click();
    assert.equal(await animated.locator('.rx-app').getAttribute('data-rx-motion'),'off');
    await animated.locator('[data-rx-sound]').click();
    assert.equal(await animated.locator('[data-rx-sound]').getAttribute('aria-pressed'),'true');
    assert.equal(await animated.evaluate(k=>localStorage.getItem(k),key),stableMotion);
    await animated.locator('[data-rx-lane="3"]').click();
    assert.equal(await animated.locator('[data-rx-motion-stage]').count(),0);
    const quietRaw=await animated.evaluate(k=>localStorage.getItem(k),key);
    await animated.locator('[data-rx-motion-mode]').click();
    assert.equal(await animated.locator('.rx-app').getAttribute('data-rx-motion'),'standard');
    assert.equal(await animated.locator('.rx-app').getAttribute('data-rx-quiet'),'true');
    assert.equal(await animated.locator('[data-rx-motion-stage],[data-rx-cell][data-impact]').count(),0);
    assert.equal(await animated.locator('.rx-action-pulse').evaluate(e=>getComputedStyle(e).animationName),'none');
    assert.equal(await animated.evaluate(k=>localStorage.getItem(k),key),quietRaw);
    await animated.reload();await animated.locator('[data-rx-resume]').click();
    assert.equal(await animated.locator('[data-rx-motion-stage]').count(),0);
    assert.equal(await animated.locator('[data-rx-sound]').getAttribute('aria-pressed'),'false');
    assert.deepEqual(motionErrors,[]);
    // Prepared valid nonzero rotation; observe actual signed delta before the disposable overlay disappears.
    await animated.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.board.blocks=[{id:'turn-frozen',r:4,c:0,val:2,isFrozen:true}];s.board.nextPiece=3;s.board.maxBlock=3;s.board.rotationRemaining=1;s.board.nextRotationDelta=90;localStorage.setItem(k,JSON.stringify(s));},key);
    await animated.reload();await animated.locator('[data-rx-resume]').click();
    await animated.evaluate(()=>{window.__turnObserved=[];new MutationObserver(()=>{for(const e of document.querySelectorAll('[data-rx-turn-direction]'))window.__turnObserved.push([e.dataset.rxTurnDirection,Number(e.dataset.rxTurnDegrees),Number(e.dataset.rxTurnFrom),Number(e.dataset.rxTurnTo),Boolean(document.querySelector('[data-turn-thawed=true]'))]);}).observe(document.body,{subtree:true,childList:true});});
    const beforeTurn=await animated.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await animated.locator('[data-rx-lane="2"]').click();await animated.waitForFunction(()=>window.__turnObserved.length>0);
    await animated.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    const turnedRaw=await animated.evaluate(k=>localStorage.getItem(k),key),turned=JSON.parse(turnedRaw);
    const angle=n=>((n%360)+360)%360;
    assert.equal(turned.board.angle,beforeTurn.board.angle+90);
    assert.ok((await animated.evaluate(()=>window.__turnObserved)).some(([direction,degrees,from,to,thawed])=>direction==='cw'&&degrees===90&&from===angle(beforeTurn.board.angle)&&to===angle(turned.board.angle)&&thawed));
    assert.equal(turned.board.blocks.some(b=>b.isFrozen),false);
    await animated.reload();await animated.locator('[data-rx-resume]').click();assert.equal(await animated.locator('[data-rx-turn-direction]').count(),0);assert.equal(await animated.evaluate(k=>localStorage.getItem(k),key),turnedRaw);
    assert.deepEqual(motionErrors,[]);await motionContext.close();
    console.log('Reactor direct board input, keyboard, committed physical motion, rotation and session AV controls passed');
    // Real contact animation in an isolated deterministic fixture. Observe
    // the DOM while the action runs rather than rely on a screenshot race.
    const contactContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    const contact=await contactContext.newPage();const contactErrors=[];contact.on('pageerror',e=>contactErrors.push(e.message));
    await contact.goto(url);await openPractice(contact);await contact.locator('[data-rx-start]').click();
    await contact.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.board.nextPiece=6;s.board.fields=[{type:'nebula',r:4,c:2}];localStorage.setItem(k,JSON.stringify(s));},key);
    await contact.reload();await contact.locator('[data-rx-resume]').click();
    await contact.evaluate(()=>{
        window.__terrainEffects=[];window.__terrainAccents=[];
        const observe=()=>{for(const e of document.querySelectorAll('.rx-motion-layer .qdrop-impact[data-effect]'))window.__terrainEffects.push(e.dataset.effect);for(const e of document.querySelectorAll('[data-rx-terrain-accent]'))window.__terrainAccents.push([e.dataset.rxTerrainAccent,e.dataset.rxTerrainEvent]);};
        new MutationObserver(observe).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-effect']});
    });
    await contact.locator('[data-rx-lane="2"]').click();
    await contact.waitForFunction(()=>window.__terrainEffects.includes('nebula'));
    await contact.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    const contacted=await contact.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(contacted.board.blocks[0].isMutated,true);assert.ok([1,2].includes(contacted.board.blocks[0].val));
    assert.ok((await contact.evaluate(()=>window.__terrainAccents)).some(a=>a[0]==='nebula'&&a[1]==='mutation'));
    const contactRaw=await contact.evaluate(k=>localStorage.getItem(k),key);
    await contact.reload();await contact.locator('[data-rx-resume]').click();assert.equal(await contact.locator('[data-rx-terrain-accent]').count(),0);assert.equal(await contact.evaluate(k=>localStorage.getItem(k),key),contactRaw);
    await contact.screenshot({path:'reactor-screenshots/original-nebula-after-contact-390x844-it.png'});
    assert.deepEqual(contactErrors,[]);await contactContext.close();
    console.log('Original nebula optical effect observed during committed contact animation');
    const navContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const nav=await navContext.newPage();await nav.goto(url);await openPractice(nav);await nav.locator('[data-rx-start]').click();
    const initial=await nav.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    for(const mode of ['gatekeeper','beacon']){
        const fixture=structuredClone(initial);fixture.board.navigationMode=mode;
        await nav.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture});
        await nav.reload();await nav.locator('[data-rx-resume]').click();
        if(mode==='gatekeeper'){
            const gate=nav.locator('[data-rx-gated=true]');assert.equal(await gate.count(),1);assert.equal(await gate.isDisabled(),true);
            assert.equal(await nav.locator('.qdrop-gate-shutter').count(),1);
            const before=await nav.evaluate(k=>localStorage.getItem(k),key);
            const lane=Number(await gate.getAttribute('data-rx-lane'));await nav.keyboard.press(String(lane+1));
            assert.equal(await nav.evaluate(k=>localStorage.getItem(k),key),before);
        }else{
            assert.equal(await nav.locator('.qdrop-beacon-pad').count(),1);
            await nav.screenshot({path:'reactor-screenshots/original-beacon-fixture-390x844-it.png'});
            await nav.locator('[data-rx-beacon=true]').click();
            const after=await nav.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(after.board.navigation.captures,1);
            assert.equal(await nav.locator('.qdrop-beacon-pad').count(),0);
        }
    }
    await navContext.close();
    // Owned relic fixture through the real browser command path. Validate
    // original fusion optics, durable sequence result and stable reload.
    const fusionContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    const fusionPage=await fusionContext.newPage(),fusionErrors=[];fusionPage.on('pageerror',e=>fusionErrors.push(e.message));
    await fusionPage.goto(url);await openPractice(fusionPage);await fusionPage.locator('[data-rx-start]').click();
    await fusionPage.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.relics=[{id:'sequencer',level:1}];s.initialRelics=structuredClone(s.relics);s.board.nextPiece=3;s.board.maxBlock=3;s.board.blocks=[{id:'seq-a',r:4,c:0,val:1,isFrozen:false},{id:'seq-b',r:4,c:1,val:2,isFrozen:false}];localStorage.setItem(k,JSON.stringify(s));},key);
    await fusionPage.reload();await fusionPage.locator('[data-rx-resume]').click();
    await fusionPage.evaluate(()=>{window.__fusionObserved=false;window.__fusionAccents=[];new MutationObserver(()=>{if(document.querySelector('.rx-motion-layer .qdrop-impact[data-effect="fusion"]'))window.__fusionObserved=true;for(const e of document.querySelectorAll('[data-rx-fusion-accent]'))window.__fusionAccents.push({tier:Number(e.dataset.rxFusionAccent),wave:Number(e.dataset.rxFusionWave),size:Number(e.dataset.rxFusionSize),result:Number(e.dataset.rxFusionResult)});}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-effect']});});
    await fusionPage.locator('[data-rx-lane="2"]').click();
    await fusionPage.waitForFunction(()=>window.__fusionObserved);
    await fusionPage.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    const fusionRaw=await fusionPage.evaluate(k=>localStorage.getItem(k),key),fusionResult=JSON.parse(fusionRaw);
    assert.equal(fusionResult.encounter.score,337);assert.equal(fusionResult.board.blocks.length,1);assert.equal(fusionResult.board.blocks[0].val,4);
    const accents=await fusionPage.evaluate(()=>window.__fusionAccents);assert.ok(accents.some(a=>a.result===4&&a.size===3&&a.wave>=1),JSON.stringify(accents));
    assert.equal(await fusionPage.locator('[data-rx-cell][data-impact]').count(),0,'No duplicate static fusion animation');
    const activated=fusionPage.locator('[data-rx-owned-relic="sequencer"]');assert.equal(await activated.getAttribute('data-rx-relic-triggered'),'true');assert.ok((await activated.getAttribute('data-rx-relic-reasons')).split(',').includes('fusion'));assert.equal(await fusionPage.locator('[data-rx-relic-ledger]').count(),1);assert.equal(Object.hasOwn(fusionResult,'relicActivations'),false);
    await fusionPage.screenshot({path:'reactor-screenshots/sequencer-committed-fixture-390x844-it.png'});
    await fusionPage.emulateMedia({reducedMotion:'reduce'});await fusionPage.waitForFunction(()=>document.querySelector('.rx-app').dataset.rxQuiet==='true');
    await fusionPage.emulateMedia({reducedMotion:'no-preference'});assert.equal(await activated.evaluate(e=>getComputedStyle(e).animationName),'none');
    assert.equal(await fusionPage.evaluate(k=>localStorage.getItem(k),key),fusionRaw);
    await fusionPage.reload();await fusionPage.locator('[data-rx-resume]').click();assert.equal(await fusionPage.evaluate(k=>localStorage.getItem(k),key),fusionRaw);
    assert.equal(await fusionPage.locator('[data-rx-motion-stage]').count(),0);assert.equal(await fusionPage.locator('[data-rx-fusion-accent]').count(),0);assert.equal(await fusionPage.locator('[data-rx-relic-triggered=true]').count(),0);assert.deepEqual(fusionErrors,[]);
    await fusionContext.close();
    console.log('Reactor Sequencer fixture: original fusion optics, exact durable score and no replay after reload');
    // Rare ownership fixtures use a genuine blank snapshot and the real
    // renderer/runtime. No test-only ability endpoint or mocked reducer.
    const rareContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const rare=await rareContext.newPage(),rareErrors=[];
    rare.on('pageerror',e=>rareErrors.push(e.message));
    await rare.goto(url);await openPractice(rare);await rare.locator('[data-rx-start]').click();
    const blank=await rare.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const allRare=['big_bang','supernova','time_stasis','unstable_core','wormhole'];
    const piece=(id,c,val)=>({id,r:4,c,val,isFrozen:false});
    const rareRaw=()=>rare.evaluate(k=>localStorage.getItem(k),key);
    const rareState=async()=>JSON.parse(await rareRaw());
    const cell=i=>rare.locator('[data-rx-cell="'+i+'"]');
    const tool=id=>rare.locator('[data-rx-rare="'+id+'"]');
    async function installRare(blocks,extra={}){
        const fixture=structuredClone(blank);
        fixture.relics=allRare.map(id=>({id,level:1}));fixture.initialRelics=structuredClone(fixture.relics);
        fixture.gadgets.rareOwned=[...allRare];fixture.board.blocks=blocks;
        fixture.board.maxBlock=Math.max(1,...blocks.map(b=>b.val));fixture.board.nextPiece=8;
        Object.assign(fixture.board,extra);
        await rare.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture});
        await rare.reload();await rare.locator('[data-rx-resume]').click();
        await rare.locator('[data-rx-board]').waitFor();
        assert.equal(await rareRaw(),JSON.stringify(fixture));
        assert.equal(await rare.locator('[data-rx-motion-stage]').count(),0);
    }
    await installRare([piece('low',0,1),piece('wall',1,-2),piece('a',2,5),piece('b',4,8)]);
    // All five ability buttons have original art, do not overlap, and
    // remain reachable on narrow portrait and landscape in both languages.
    for(const [width,height] of [[320,568],[360,640],[390,700],[390,844],[430,932],[844,390],[1280,800]]){
        await rare.setViewportSize({width,height});
        for(const lang of ['it','en']){
            if(await rare.locator('.rx-app').getAttribute('lang')!==lang)await rare.getByRole('button',{name:'Language',exact:true}).click();
            const buttons=rare.locator('[data-rx-dock-group] button');
            assert.equal(await buttons.count(),7);
            for(const btn of await buttons.all()){
                await btn.scrollIntoViewIfNeeded();
                const box=await btn.boundingBox();assert.ok(box&&box.width>0&&box.height>0&&box.x>=-1&&box.x+box.width<=width+1,JSON.stringify({width,height,lang,box}));
                const img=btn.locator('img').first();await img.evaluate(x=>x.decode());
                assert.ok(await img.evaluate(x=>x.naturalWidth>0));
            }
            const metrics=await rare.evaluate(()=>{
                const boxes=[...document.querySelectorAll('[data-rx-dock-group] button')].map(e=>e.getBoundingClientRect());
                const overlaps=boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
                return {overlaps,overflow:document.documentElement.scrollWidth-innerWidth,appOverflow:document.querySelector('.rx-app').scrollWidth-document.querySelector('.rx-app').clientWidth};
            });
            assert.ok(!metrics.overlaps&&metrics.overflow<=1&&metrics.appOverflow<=1,JSON.stringify({width,height,lang,metrics}));
            await rare.locator('[data-rx-dock-group]').scrollIntoViewIfNeeded();
            await rare.screenshot({path:'reactor-screenshots/rare-dock-'+width+'x'+height+'-'+lang+'.png'});
        }
    }
    await rare.setViewportSize({width:390,height:844});
    const stableRare=await rareRaw();
    await tool('wormhole').click();await cell(22).click();
    assert.equal(await cell(22).getAttribute('aria-pressed'),'true');
    assert.equal(await rare.locator('[data-rx-worm-source]').count(),1);
    await rare.keyboard.press('Escape');
    assert.equal(await tool('wormhole').getAttribute('aria-pressed'),'false');assert.equal(await rareRaw(),stableRare);
    await tool('wormhole').click();await cell(22).click();await cell(22).click();
    assert.equal(await cell(22).getAttribute('aria-pressed'),'false');assert.equal(await rareRaw(),stableRare);
    await cell(22).click();await cell(24).click();
    let state=await rareState();
    assert.equal(state.board.blocks.find(x=>x.id==='a').c,4);assert.equal(state.board.blocks.find(x=>x.id==='b').c,2);
    assert.equal(state.gadgets.rareUses.wormhole,1);assert.equal(state.encounter.energy.spent,0);assert.ok(await tool('wormhole').isDisabled());
    await rare.locator('[data-rx-blast]').click();await cell(16).focus();
    assert.equal(await rare.locator('.qdrop-target-cell').count(),9);
    const beforeBlast=await rareRaw();await rare.keyboard.press('Escape');assert.equal(await rareRaw(),beforeBlast);
    await rare.locator('[data-rx-blast]').click();await cell(16).click();
    state=await rareState();assert.equal(state.gadgets.rareUses.unstable_core,1);assert.equal(state.gadgets.unstableCooldown,2);
    assert.equal(state.board.blocks.some(x=>x.id==='low'),false);assert.equal(state.board.blocks.find(x=>x.id==='wall').val,-1);
    assert.equal(state.encounter.energy.spent,0);assert.ok(await rare.locator('[data-rx-blast]').isDisabled());
    const beforeReload=await rareRaw();await rare.reload();await rare.locator('[data-rx-resume]').click();assert.equal(await rareRaw(),beforeReload);
    assert.ok(await rare.locator('[data-rx-blast]').isDisabled());assert.equal(await rare.locator('[data-rx-motion-stage]').count(),0);
    await installRare([piece('a',0,3),piece('b',4,8)]);
    await rare.locator('[data-rx-evolver]').click();state=await rareState();
    assert.equal(state.gadgets.supernovaUsed,true);assert.equal(state.board.supernovaPhase,1);
    assert.deepEqual(state.board.blocks.map(b=>b.val).sort((a,b)=>a-b),[4,9]);assert.ok(await rare.locator('[data-rx-evolver]').isDisabled());
    await installRare([piece('a',0,3),piece('b',4,8)]);
    await tool('big_bang').click();state=await rareState();
    assert.equal(state.gadgets.rareUses.big_bang,1);assert.deepEqual(state.board.blocks.map(b=>b.id).sort(),['a','b']);
    assert.ok(await tool('big_bang').isDisabled());assert.equal(state.encounter.energy.spent,0);
    await installRare([piece('a',4,9)],{rotationRemaining:1,nextRotationDelta:90});
    await tool('time_stasis').click();assert.equal((await rareState()).board.stasisLaunches,5);assert.ok(await tool('time_stasis').isDisabled());
    await rare.locator('[data-rx-lane="0"]').click();state=await rareState();
    assert.equal(state.board.stasisLaunches,4);assert.equal(state.board.rotationRemaining,1);assert.equal(state.board.angle,0);
    assert.equal(state.encounter.energy.spent,1);assert.ok((await rare.locator('[data-rx-stasis]').innerText()).includes('4'));
    assert.deepEqual(rareErrors,[]);await rareContext.close();
    console.log('Rare dock fixtures: five real active abilities, 14 viewport/language layouts, targeting/cancel, charge and reload');
    // Dedicated normal-motion rare fixture. Observe transient committed
    // DOM effects instead of guessing when a single screenshot will land.
    const fxContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference'});
    const fx=await fxContext.newPage(),fxErrors=[];fx.on('pageerror',e=>fxErrors.push(e.message));
    await fx.goto(url);await openPractice(fx);await fx.locator('[data-rx-start]').click();
    for(const id of ['big_bang','time_stasis','supernova','wormhole','unstable_core']){
        const fixture=structuredClone(blank);
        fixture.relics=[{id,level:1}];fixture.initialRelics=structuredClone(fixture.relics);fixture.gadgets.rareOwned=[id];
        fixture.board.blocks=[piece('a',0,1),piece('b',4,8)];fixture.board.maxBlock=8;fixture.board.nextPiece=7;
        await fx.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture});
        await fx.reload();await fx.locator('[data-rx-resume]').click();
        await fx.evaluate(()=>{
            window.__rareFxSeen=[];
            const observe=()=>{
                for(const e of document.querySelectorAll('.rx-motion-layer [data-rx-rare-fx],.rx-motion-layer [data-effect],.rx-motion-layer [data-upgraded=true],.rx-motion-layer [data-teleport=true]')){
                    window.__rareFxSeen.push(e.dataset.rxRareFx||e.dataset.effect||(e.dataset.upgraded?'upgrade-sprite':'teleport-sprite'));
                }
            };
            new MutationObserver(observe).observe(document.body,{subtree:true,childList:true});
        });
        if(id==='supernova')await fx.locator('[data-rx-evolver]').click();
        else if(id==='wormhole'){await fx.locator('[data-rx-rare="wormhole"]').click();await fx.locator('[data-rx-cell="20"]').click();await fx.locator('[data-rx-cell="24"]').click();}
        else if(id==='unstable_core'){await fx.locator('[data-rx-blast]').click();await fx.locator('[data-rx-cell="20"]').click();}
        else await fx.locator('[data-rx-rare="'+id+'"]').click();
        const expected={big_bang:'big_bang',time_stasis:'stasis_start',supernova:'upgrade-sprite',wormhole:'portal',unstable_core:'blast'}[id];
        await fx.waitForFunction(expected=>window.__rareFxSeen.includes(expected),expected);
        const committedRare=await fx.evaluate(k=>localStorage.getItem(k),key);
        assert.equal(JSON.parse(committedRare).gadgets.rareUses[id],1);
        await fx.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
        assert.equal(await fx.evaluate(k=>localStorage.getItem(k),key),committedRare);
        await fx.reload();await fx.locator('[data-rx-resume]').click();
        assert.equal(await fx.locator('[data-rx-motion-stage]').count(),0);
        assert.equal(await fx.evaluate(k=>localStorage.getItem(k),key),committedRare);
    }
    // Real blast with all three material outcomes and a surviving untouched cube.
    // Unstable Core only destroys positive values 1–4; a 5 is immune.
    const impactFixture=structuredClone(blank);
    impactFixture.relics=[{id:'unstable_core',level:1}];impactFixture.initialRelics=structuredClone(impactFixture.relics);impactFixture.gadgets.rareOwned=['unstable_core'];
    impactFixture.board.blocks=[piece('reinforced',1,-3),piece('weak',2,-1),piece('numeric',3,4),piece('outside',4,8)];impactFixture.board.maxBlock=8;impactFixture.board.nextPiece=7;
    await fx.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture:impactFixture});
    await fx.reload();await fx.locator('[data-rx-resume]').click();
    await fx.evaluate(()=>{window.__destructionSeen=[];new MutationObserver(()=>{for(const e of document.querySelectorAll('[data-rx-destruction]'))window.__destructionSeen.push([e.dataset.rxDestruction,e.dataset.rxDestructionSource,Number(e.dataset.rxDestructionDepth),Number(e.dataset.rxWallRemaining)]);}).observe(document.body,{subtree:true,childList:true});});
    await fx.locator('[data-rx-blast]').click();await fx.locator('[data-rx-cell="22"]').click();
    await fx.waitForFunction(()=>window.__destructionSeen.some(a=>a[0]==='fracture'));
    await fx.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    const impactRaw=await fx.evaluate(k=>localStorage.getItem(k),key),impact=JSON.parse(impactRaw),seen=await fx.evaluate(()=>window.__destructionSeen);
    for(const [kind,source,depth,remaining] of [['fracture','blast',3,2],['shatter','blast',1,0],['shatter','blast',0,0]])assert.ok(seen.some(a=>a[0]===kind&&a[1]===source&&a[2]===depth&&a[3]===remaining),JSON.stringify(seen));
    assert.deepEqual(impact.board.blocks.map(b=>[b.id,b.val]).sort(),[['outside',8],['reinforced',-2]]);
    assert.equal(impact.gadgets.rareUses.unstable_core,1);
    await fx.reload();await fx.locator('[data-rx-resume]').click();assert.equal(await fx.locator('[data-rx-destruction]').count(),0);assert.equal(await fx.evaluate(k=>localStorage.getItem(k),key),impactRaw);
    assert.deepEqual(fxErrors,[]);await fxContext.close();
    console.log('Rare normal-motion fixtures: real committed optical events, blast fracture/shatter and no replay after reload');
    // Explicit curated-start integration; prepared P1 board/wallet fixture,
    // actual UI launch, extract, buy, sell, reroll and route journal actions.
    const researchContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const researchPage=await researchContext.newPage(),researchErrors=[];researchPage.on('pageerror',e=>researchErrors.push(e.message));
    const researchRaw=()=>researchPage.evaluate(k=>localStorage.getItem(k),key);
    await researchPage.goto(url);await openPractice(researchPage);await researchPage.locator('#rx-seed').fill('browser-research');await researchPage.locator('[data-rx-research-start]').click();
    const researchFixture=JSON.parse(await researchRaw());assert.ok(researchFixture.research?.pool.length>0);assert.equal(researchFixture.atlasMode,'seeded-v5');
    researchFixture.board.blocks=[{id:'research-a',r:4,c:0,val:10,isFrozen:false},{id:'research-b',r:4,c:1,val:10,isFrozen:false}];
    researchFixture.board.nextPiece=10;researchFixture.board.maxBlock=10;researchFixture.encounter.wallet=500;
    await researchPage.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture:researchFixture});
    await researchPage.reload();await researchPage.locator('[data-rx-resume]').click();
    await researchPage.locator('[data-rx-lane="2"]').click();await researchPage.locator('[data-rx-extract]').click();
    const initialOffers=await researchPage.locator('[data-rx-offer]').evaluateAll(els=>els.map(e=>e.dataset.rxOffer));
    const beforeMarketInspection=await researchRaw();
    const marketWallet=await researchPage.locator('.rx-workshop .qdrop-shop-balance strong').innerText();
    const numericWallet=Number(marketWallet.replace(/[^0-9]/g,''));
    for(const node of await researchPage.locator('[data-rx-offer]').all()){
        const id=await node.getAttribute('data-rx-offer');await node.click();
        const inspector=researchPage.locator('[data-rx-workshop-inspector]');assert.equal(await inspector.getAttribute('data-rx-workshop-inspector'),id);
        assert.equal(await inspector.locator('[data-rx-inspector-price]').getAttribute('data-rx-inspector-price'),await node.getAttribute('data-rx-offer-price'));
        assert.equal(await inspector.locator('[data-rx-inspector-level]').getAttribute('data-rx-inspector-level'),await node.getAttribute('data-rx-offer-level'));
        if(await node.getAttribute('data-available')==='true')assert.equal(Number(await inspector.locator('[data-rx-wallet-after]').getAttribute('data-rx-wallet-after')),numericWallet-Number(await node.getAttribute('data-rx-offer-price')));
        assert.equal(await researchRaw(),beforeMarketInspection,'Inspecting an offer must not change the journal');
    }
    await researchPage.locator('[data-rx-offer][data-available="true"]').first().click();
    const buyButton=researchPage.locator('[data-rx-buy]:not(:disabled)');await buyButton.waitFor();const purchased=await buyButton.getAttribute('data-rx-buy');
    const expectedWallet=Number(await researchPage.locator('[data-rx-wallet-after]').getAttribute('data-rx-wallet-after'));
    await buyButton.click();assert.deepEqual(await researchPage.locator('[data-rx-offer]').evaluateAll(els=>els.map(e=>e.dataset.rxOffer)),initialOffers.filter(id=>id!==purchased));
    assert.equal(Number((await researchPage.locator('.rx-workshop .qdrop-shop-balance strong').innerText()).replace(/[^0-9]/g,'')),expectedWallet);
    const boughtRaw=await researchRaw();await researchPage.reload();await researchPage.locator('[data-rx-resume]').click();assert.equal(await researchRaw(),boughtRaw);
    await researchPage.locator('[data-rx-sell="'+purchased+'"]').click();assert.equal(JSON.parse(await researchRaw()).relics.some(r=>r.id===purchased),false);
    await researchPage.locator('[data-rx-reroll]').click();await researchPage.screenshot({path:'reactor-screenshots/research-workshop-prepared-390x844-it.png'});
    const nextBuy=researchPage.locator('[data-rx-buy]:not(:disabled)');await nextBuy.waitFor();const nextId=await nextBuy.getAttribute('data-rx-buy');await nextBuy.click();
    await researchPage.locator('[data-rx-open-atlas]').click();
    const nodes=()=>researchPage.locator('[data-rx-node-id]').evaluateAll(els=>els.map(e=>[e.dataset.rxNodeId,e.dataset.rxNodeLane]));
    const firstNodes=await nodes();assert.equal(firstNodes.length,3);assert.deepEqual(firstNodes.map(n=>n[1]),['-1','0','1']);assert.equal(firstNodes[1][0],'reactor-atlas-v1:p2:transit');
    assert.equal(await researchPage.locator('.rx-atlas-unknown').count(),1);
    const beforeInspection=await researchRaw();
    const history=researchPage.locator('.rx-atlas-history');assert.equal(await history.getAttribute('open'),null);
    await history.locator('summary').click();assert.equal(await researchPage.locator('.rx-atlas-unknown').isVisible(),true);await history.locator('summary').click();
    for(const node of await researchPage.locator('[data-rx-route]').all()){
        const route=await node.getAttribute('data-rx-route');await node.click();
        const inspector=researchPage.locator('[data-rx-route-inspector]');assert.equal(await inspector.getAttribute('data-rx-route-inspector'),route);
        assert.equal(await node.getAttribute('aria-pressed'),'true');
        for(const metric of ['target','energy','gold'])assert.equal(await inspector.locator('[data-rx-inspector-'+metric+']').getAttribute('data-rx-inspector-'+metric),await node.getAttribute('data-rx-route-'+metric));
        assert.equal(await researchRaw(),beforeInspection,'Route inspection must not mutate the journal');
    }
    await researchPage.locator('[data-rx-route="transit"]').click();
    assert.ok((await researchPage.locator('.rx-map').evaluate(e=>getComputedStyle(e).backgroundImage)).includes('fracture-landscape'),'Original sector art missing');
    await researchPage.screenshot({path:'reactor-screenshots/seeded-atlas-frontier-390x844-it.png',fullPage:true});
    await researchPage.reload();await researchPage.locator('[data-rx-resume]').click();await researchPage.locator('[data-rx-open-atlas]').click();assert.deepEqual(await nodes(),firstNodes);
    await researchPage.locator('[data-rx-route="transit"]').click();await researchPage.locator('[data-rx-enter]').click();
    const next=JSON.parse(await researchRaw());assert.equal(next.encounter.contract.phase,2);assert.ok(next.relics.some(r=>r.id===nextId));assert.deepEqual(next.research,researchFixture.research);
    assert.deepEqual(researchErrors,[]);assert.deepEqual(await researchPage.evaluate(k=>Object.keys(localStorage).filter(x=>x!==k),key),[]);await researchContext.close();
    console.log('Curated research browser prepared fixture: frozen batch, paid purchase/sale, reroll, reload and next-phase ownership');
    // Real read-only bridge over a representative previously earned V1 profile.
    const profileContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),profilePage=await profileContext.newPage();
    await profilePage.goto(url);
    const legacy={quantumFragments:630,unlockedCores:['core_heavy'],unlockedRelics:['thermal_core','recycler'],discoveredRelics:['mirror'],selectedCore:'core_heavy',equippedConfigurations:{core_heavy:'core_heavy:titan'},coreMastery:{version:1,cores:{core_heavy:{bestPhase:6,lifetime:{wallsDestroyed:30},tier3:true,claimedRewards:[1,2,3]}},receipts:{}}};
    const legacyRaw=JSON.stringify(legacy),activeRaw='preserve-active-classic-run';
    await profilePage.evaluate(({legacyRaw,activeRaw})=>{localStorage.setItem('qdrop_meta_save',legacyRaw);localStorage.setItem('qdrop_active_run',activeRaw);},{legacyRaw,activeRaw});
    await profilePage.reload();assert.equal(await profilePage.locator('[data-rx-profile-status]').getAttribute('data-rx-profile-status'),'ready');
    assert.equal(await profilePage.locator('[data-rx-configuration]').inputValue(),'core_heavy:titan');
    assert.equal(await profilePage.locator('option[value="core_chaotic:vortex"]').isDisabled(),true);
    await profilePage.screenshot({path:'reactor-screenshots/profile-preparation-390x844-it.png'});
    await openPractice(profilePage);await profilePage.locator('#rx-seed').fill('profile-bridge-browser');await profilePage.locator('[data-rx-research-start]').click();
    const bridged=await profilePage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(bridged.configurationId,'core_heavy:titan');assert.deepEqual(bridged.research.unlockedRelics,['recycler','thermal_core']);assert.equal(bridged.board.blocks.length,2);
    const bytes=()=>profilePage.evaluate(()=>[localStorage.getItem('qdrop_meta_save'),localStorage.getItem('qdrop_active_run')]);assert.deepEqual(await bytes(),[legacyRaw,activeRaw]);
    await profilePage.reload();await profilePage.locator('[data-rx-resume]').click();assert.deepEqual(await bytes(),[legacyRaw,activeRaw]);
    await profileContext.close();console.log('V1 profile bridge browser: actual earned Titan configuration and research, exact original storage unchanged');
    // Blank seed uses the actual eligible curated start. Prepare a pre-loss
    // board, then finish via real UI action and inject a receipt write fault.
    const receiptContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),receiptPage=await receiptContext.newPage();
    const receiptPrefix='qdrop_reactor_receipt_v1:',receiptErrors=[];receiptPage.on('pageerror',e=>receiptErrors.push(e.message));
    await receiptPage.goto(url);await receiptPage.locator('[data-rx-research-start]').click();
    const lossFixture=await receiptPage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(lossFixture.progressionMode,'random');
    lossFixture.encounter.energy.spent=lossFixture.encounter.energy.start-1;lossFixture.encounter.energy.current=1;lossFixture.encounter.revision=lossFixture.encounter.energy.spent+1;lossFixture.revision=lossFixture.encounter.revision;lossFixture.board.launchCount=lossFixture.encounter.energy.spent;
    lossFixture.board.blocks=[];lossFixture.board.nextPiece=8;lossFixture.board.maxBlock=8;lossFixture.board.rotationRemaining=4;
    await receiptPage.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture:lossFixture});
    await receiptPage.reload();await receiptPage.locator('[data-rx-resume]').click();await receiptPage.locator('[data-rx-lane="2"]').click();
    await receiptPage.locator('[data-rx-receipt="pending"]').waitFor();
    assert.equal(await receiptPage.locator('[data-rx-outcome]').getAttribute('data-rx-outcome'),'lost');
    assert.equal(await receiptPage.locator('[data-rx-recap-phase]').count(),12);
    assert.equal(await receiptPage.locator('[data-rx-cleared-count]').getAttribute('data-rx-cleared-count'),'0');
    assert.equal(await receiptPage.locator('[data-rx-consolation]').getAttribute('data-rx-consolation'),'1');
    assert.equal(await receiptPage.locator('[data-rx-reward-total]').getAttribute('data-rx-reward-total'),'1');
    assert.equal(await receiptPage.locator('[data-rx-record-kind]').getAttribute('data-rx-record-kind'),'first');
    assert.equal(await receiptPage.locator('[data-rx-recap-balance]').count(),0);
    const terminalRaw=await receiptPage.evaluate(k=>localStorage.getItem(k),key);
    await receiptPage.evaluate(prefix=>{const real=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith(prefix)){Storage.prototype.setItem=real;throw new DOMException('Test quota','QuotaExceededError');}return real.call(this,k,v);};},receiptPrefix);
    await receiptPage.locator('[data-rx-claim-progress]').click();assert.equal(await receiptPage.locator('[data-rx-receipt]').getAttribute('data-rx-receipt'),'pending');
    assert.equal(await receiptPage.evaluate(k=>localStorage.getItem(k),key),terminalRaw);
    await receiptPage.locator('[data-rx-claim-progress]').click();await receiptPage.locator('[data-rx-receipt="claimed"]').waitFor();
    const stored=()=>receiptPage.evaluate(prefix=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>localStorage.getItem(k)),receiptPrefix);
    const claimed=await stored();assert.equal(claimed.length,1);assert.equal(JSON.parse(claimed[0]).fragments,1);
    assert.equal(await receiptPage.locator('[data-rx-recap-balance]').innerText(),'1 ◇');
    assert.equal(await receiptPage.locator('[data-rx-record-kind]').getAttribute('data-rx-record-kind'),'first');
    await receiptPage.reload();await receiptPage.locator('[data-rx-resume]').click();assert.equal(await receiptPage.locator('[data-rx-claim-progress]').isDisabled(),true);assert.deepEqual(await stored(),claimed);
    await receiptPage.screenshot({path:'reactor-screenshots/progression-claimed-loss-390x844-it.png'});
    for(const [width,height] of [[320,568],[844,390],[1280,800]]){await receiptPage.setViewportSize({width,height});for(const lang of ['it','en']){if(await receiptPage.locator('.rx-app').getAttribute('lang')!==lang)await receiptPage.getByRole('button',{name:'Language',exact:true}).click();assert.ok(await receiptPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('.rx-app').scrollWidth<=document.querySelector('.rx-app').clientWidth+1));await receiptPage.screenshot({path:'reactor-screenshots/recap-loss-'+width+'x'+height+'-'+lang+'.png',fullPage:true});}}
    // Confirm real manual-seed path never receives a terminal receipt.
    await receiptPage.evaluate(k=>localStorage.removeItem(k),key);await receiptPage.reload();await openPractice(receiptPage);await receiptPage.locator('#rx-seed').fill('practice-only');await receiptPage.locator('[data-rx-research-start]').click();
    const practice=await receiptPage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(practice.progressionMode,'practice');
    assert.deepEqual(await stored(),claimed);assert.deepEqual(receiptErrors,[]);await receiptContext.close();
    console.log('V2 terminal receipt browser: eligible loss, quota failure, exact recovery, reload and manual seed exclusion');
    // Prepared valid terminal archive currency, real browser Web Lock purchase,
    // reload, inherited profile byte preservation and next-run research pool.
    const obsContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),obs=await obsContext.newPage(),obsErrors=[];obs.on('pageerror',e=>obsErrors.push(e.message));
    await obs.goto(url);await obs.evaluate(()=>{localStorage.setItem('qdrop_meta_save',JSON.stringify({unlockedRelics:[],quantumFragments:99}));localStorage.setItem('qdrop_reactor_receipt_v1:obs-earned',JSON.stringify({version:1,runId:'obs-earned',seed:'obs',revision:30,configurationId:'core_standard:equilibrium',outcome:'sector-clear',cleared:3,score:6000,paidLaunches:20,fragments:10,discoveries:[]}));});
    await obs.reload();await obs.locator('[data-rx-research-open]').click();await obs.locator('[data-rx-observatory]').waitFor();
    assert.equal(await obs.locator('[data-rx-research-balance]').innerText(),'10');
    const obsBefore=await obs.evaluate(()=>localStorage.getItem('qdrop_reactor_research_v1'));
    assert.equal(await obs.locator('[data-rx-protocol-length]').getAttribute('data-rx-protocol-length'),'12');
    assert.equal(await obs.locator('[data-rx-research-count]').getAttribute('data-rx-research-count'),'0');
    await obs.locator('[data-rx-project="architect"]').click();assert.equal(await obs.locator('[data-rx-research-buy]').isDisabled(),true);
    await obs.locator('[data-rx-project="discount"]').click();assert.equal(await obs.locator('[data-rx-research-after]').getAttribute('data-rx-research-after'),'8');
    assert.equal(await obs.evaluate(()=>localStorage.getItem('qdrop_reactor_research_v1')),obsBefore);
    await obs.locator('[data-rx-research-buy]').click();await obs.locator('[data-rx-project="discount"][data-state="researched"]').waitFor();
    assert.equal(await obs.locator('[data-rx-research-balance]').innerText(),'8');
    assert.equal(await obs.locator('[data-rx-research-count]').getAttribute('data-rx-research-count'),'1');
    assert.equal(await obs.locator('[data-rx-research-status]').getAttribute('data-rx-research-status'),'researched');
    await obs.screenshot({path:'reactor-screenshots/research-observatory-390x844-it.png',fullPage:true});
    await obs.setViewportSize({width:320,height:568});assert.ok(await obs.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
    await obs.reload();await obs.locator('[data-rx-research-open]').click();assert.equal(await obs.locator('[data-rx-research-balance]').innerText(),'8');
    await obs.locator('[data-rx-protocol-buy="prep_energy_1"]').click();await obs.locator('.rx-protocol-card[data-state="researched"]').waitFor();
    assert.equal(await obs.locator('[data-rx-research-balance]').innerText(),'6');
    await obs.screenshot({path:'reactor-screenshots/research-protocols-320x568-it.png',fullPage:true});
    await obs.locator('[data-rx-research-close]').click();await obs.locator('[data-rx-preparation]').selectOption('prep_energy_1');
    await obs.locator('[data-rx-campaign="14"]').click();await obs.locator('[data-rx-research-open]').click();assert.equal(await obs.locator('[data-rx-protocol-length]').getAttribute('data-rx-protocol-length'),'14');
    assert.ok((await obs.locator('.rx-protocol-card[data-equipped=true]').innerText()).includes('Photonic +1'));
    await obs.locator('[data-rx-research-close]').click();await obs.locator('[data-rx-campaign="12"]').click();await openPractice(obs);await obs.locator('#rx-seed').fill('observatory-run');await obs.locator('[data-rx-research-start]').click();
    const researched=await obs.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.deepEqual(researched.research.unlockedRelics,['discount']);assert.equal(researched.preparation,'prep_energy_1');assert.equal(researched.encounter.energy.start,26);
    assert.equal(await obs.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_meta_save')).quantumFragments),99);assert.deepEqual(obsErrors,[]);await obsContext.close();
    console.log('Quantum Observatory browser: real Web Locks research purchase, balance, reload and frozen next run unlock');
    // Prepared valid V2 terminal archive, then actual selection of newly
    // earned specialization and protocol. No V1 profile mutation.
    const masteryContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),masteryPage=await masteryContext.newPage();
    await masteryPage.goto(url);await masteryPage.evaluate(()=>localStorage.setItem('qdrop_reactor_receipt_v1:mastery-earned',JSON.stringify({version:1,runId:'mastery-earned',seed:'mastery',revision:60,configurationId:'core_standard:equilibrium',outcome:'sector-clear',cleared:3,score:6000,paidLaunches:35,fragments:10,discoveries:[],mastery:{fusions:110,precisionFusions:0,beaconCaptures:0,wallsDestroyed:0,productiveRotations:0,validPurchases:0}})));
    await masteryPage.reload();assert.equal(await masteryPage.locator('[data-rx-meta-fragments]').innerText(),'25 frammenti disponibili');
    assert.equal(await masteryPage.locator('option[value="core_standard:synthesis"]').isDisabled(),false);assert.equal(await masteryPage.locator('option[value="core_standard:resonance"]').isDisabled(),true);assert.equal(await masteryPage.locator('option[value="core_heavy:demolisher"]').isDisabled(),false);
    await masteryPage.screenshot({path:'reactor-screenshots/mastery-ranks-preparation-390x844-it.png',fullPage:true});
    await masteryPage.locator('[data-rx-research-open]').click();assert.equal(await masteryPage.locator('[data-rx-research-balance]').innerText(),'25');await masteryPage.locator('[data-rx-protocol-buy="prep_supply"]').click();
    await masteryPage.locator('.rx-protocol-card[data-state="researched"]').waitFor();assert.equal(await masteryPage.locator('[data-rx-research-balance]').innerText(),'22');
    await masteryPage.reload();await masteryPage.locator('[data-rx-research-open]').click();assert.equal(await masteryPage.locator('[data-rx-research-balance]').innerText(),'22');await masteryPage.locator('[data-rx-protocol-buy="prep_supply_2"]').click();await masteryPage.locator('[data-rx-protocol-id="prep_supply_2"][data-state="researched"]').waitFor();assert.equal(await masteryPage.locator('[data-rx-research-balance]').innerText(),'16');
    await masteryPage.locator('[data-rx-protocol-buy="prep_supply_3"]').click();await masteryPage.locator('[data-rx-protocol-id="prep_supply_3"][data-state="researched"]').waitFor();assert.equal(await masteryPage.locator('[data-rx-research-balance]').innerText(),'4');
    await masteryPage.screenshot({path:'reactor-screenshots/logistics-progression-390x844-it.png',fullPage:true});await masteryPage.locator('[data-rx-research-close]').click();
    await masteryPage.locator('[data-rx-configuration]').selectOption('core_standard:synthesis');await masteryPage.locator('[data-rx-preparation]').selectOption('prep_supply_3');await openPractice(masteryPage);await masteryPage.locator('#rx-seed').fill('mastery-browser');await masteryPage.locator('[data-rx-research-start]').click();
    const masteryRun=await masteryPage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(masteryRun.configurationId,'core_standard:synthesis');assert.equal(masteryRun.preparation,'prep_supply_3');assert.equal(masteryRun.encounter.wallet,80);assert.equal(masteryRun.encounter.energy.start,25);assert.equal(await masteryPage.evaluate(()=>localStorage.getItem('qdrop_meta_save')),null);await masteryContext.close();
    console.log('Mastery browser: prepared terminal receipt, derived rank currency, actual research and earned specialization start');
    const controlContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),controlPage=await controlContext.newPage();
    await controlPage.goto(url);await controlPage.evaluate(()=>localStorage.setItem('qdrop_reactor_receipt_v1:control-earned',JSON.stringify({version:1,runId:'control-earned',seed:'control',revision:60,configurationId:'core_standard:equilibrium',outcome:'sector-clear',cleared:3,score:6000,paidLaunches:35,fragments:10,discoveries:[],mastery:{fusions:110,precisionFusions:0,beaconCaptures:0,wallsDestroyed:0,productiveRotations:0,validPurchases:0}})));
    await controlPage.reload();await controlPage.locator('[data-rx-research-open]').click();
    assert.ok(await controlPage.locator('[data-rx-protocol-buy="prep_control_2"]').isDisabled());
    for(const id of ['prep_control_1','prep_control_2']){await controlPage.locator('[data-rx-protocol-buy="'+id+'"]').click();await controlPage.locator('[data-rx-protocol-id="'+id+'"][data-state="researched"]').waitFor();}
    assert.equal(await controlPage.locator('[data-rx-research-balance]').innerText(),'13');
    await controlPage.locator('[data-rx-research-close]').click();await controlPage.locator('[data-rx-preparation]').selectOption('prep_control_2');
    await openPractice(controlPage);await controlPage.locator('#rx-seed').fill('control-browser');await controlPage.locator('[data-rx-research-start]').click();
    await controlPage.locator('[data-rx-laser]').waitFor();assert.equal(await controlPage.locator('[data-rx-laser] .qdrop-gadget-count').innerText(),'3');
    const controlRaw=await controlPage.evaluate(k=>localStorage.getItem(k),key);assert.equal(JSON.parse(controlRaw).gadgets.controlLevel,2);
    await controlPage.reload();await controlPage.locator('[data-rx-resume]').click();await controlPage.locator('[data-rx-laser]').waitFor();assert.equal(await controlPage.locator('[data-rx-laser] .qdrop-gadget-count').innerText(),'3');
    assert.equal(await controlPage.evaluate(k=>localStorage.getItem(k),key),controlRaw);
    await controlPage.screenshot({path:'reactor-screenshots/control-protocol-390x844-it.png'});await controlContext.close();
    const trialContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),trialPage=await trialContext.newPage();
    await trialPage.goto(url);await trialPage.evaluate(()=>localStorage.setItem('qdrop_reactor_receipt_v1:trial-earned',JSON.stringify({version:1,runId:'trial-earned',seed:'trial',revision:90,configurationId:'core_standard:equilibrium',outcome:'checkpoint-clear',cleared:6,score:40000,paidLaunches:60,fragments:25,discoveries:[],mastery:{fusions:110,precisionFusions:0,beaconCaptures:0,wallsDestroyed:0,productiveRotations:0,validPurchases:0},proof:{gravityMask:7,purchases:[]}})));
    await trialPage.reload();assert.equal(await trialPage.locator('[data-rx-meta-fragments]').innerText(),'55 frammenti disponibili');
    assert.equal(await trialPage.locator('option[value="core_standard:resonance"]').isDisabled(),false);
    await trialPage.locator('[data-rx-configuration]').selectOption('core_standard:resonance');await trialPage.locator('[data-rx-mastery-disclosure] summary').click();await trialPage.locator('[data-rx-proof-earned=true]').waitFor();
    await trialPage.screenshot({path:'reactor-screenshots/mastery-rank-iii-390x844-it.png',fullPage:true});
    await openPractice(trialPage);await trialPage.locator('#rx-seed').fill('rank-iii-browser');await trialPage.locator('[data-rx-research-start]').click();assert.equal((await trialPage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)).configurationId,'core_standard:resonance');await trialContext.close();
    console.log('Rank III browser: prepared proof receipt, original master seal, currency and actual Resonance start');
    // Real expanded start, compact rail, original controls and durable reload.
    // No fabricated late state; deeper transitions covered by engine fixtures.
    for(const length of [14,16]){
        const ctx=await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce'}),p=await ctx.newPage(),issues=[];
        p.on('pageerror',e=>issues.push(e.message));
        await p.goto(url);await p.locator('[data-rx-campaign="'+length+'"]').click();
        assert.equal(await p.locator('[data-rx-campaign="'+length+'"]').getAttribute('aria-pressed'),'true');
        await openPractice(p);await p.locator('#rx-seed').fill('expanded-browser-'+length);
        await p.screenshot({path:'reactor-screenshots/campaign-selector-'+length+'-320x568-it.png',fullPage:true});
        await p.locator('[data-rx-research-start]').click();await p.locator('[data-rx-board]').waitFor();
        const app=p.locator('.rx-app'),rail=p.locator('[data-rx-progress-phase]');
        assert.equal(await app.getAttribute('data-rx-campaign-length'),String(length));
        assert.equal(await rail.count(),length);
        assert.deepEqual(await p.locator('[data-rx-progress-phase][data-boss=true]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.rxProgressPhase))),length===14?[3,6,10,14]:[4,8,12,16]);
        assert.equal(await p.locator('[data-rx-reserve]').count(),1);
        assert.equal(await p.locator('[data-rx-board] [data-rx-cell]').count(),25);
        for(const [width,height] of [[320,568],[390,844],[844,390]]){
            await p.setViewportSize({width,height});
            for(const lang of ['it','en']){
                if(await app.getAttribute('lang')!==lang)await p.getByRole('button',{name:'Language',exact:true}).click();
                const overflow=await app.evaluate(a=>({app:a.scrollWidth-a.clientWidth,body:document.documentElement.scrollWidth-innerWidth}));
                assert.ok(overflow.app<=1&&overflow.body<=1,JSON.stringify({length,width,height,lang,overflow}));
                await p.screenshot({path:'reactor-screenshots/campaign-'+length+'-'+width+'x'+height+'-'+lang+'.png'});
            }
        }
        await p.locator('[data-rx-lane]:not(:disabled)').first().click();
        const saved=await p.evaluate(k=>localStorage.getItem(k),key),draft=JSON.parse(saved);
        assert.equal(draft.schema,'reactor-v5-draft-36');assert.equal(draft.encounter.contract.campaignId,length===14?'reactor-p14-finale-a-v1':'reactor-p16-v1');
        assert.equal(draft.encounter.energy.spent,1);
        await p.reload();await p.locator('[data-rx-resume]').click();assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),saved);
        assert.equal(await app.getAttribute('data-rx-campaign-length'),String(length));assert.deepEqual(issues,[]);
        assert.deepEqual(await p.evaluate(k=>Object.keys(localStorage).filter(x=>x!==k),key),[]);
        await ctx.close();
    }
    console.log('Expanded P14/P16 preview: actual start, rail, responsive IT/EN, reserve, one paid launch and schema36 restore');
    for(const variant of ['balance-b','power-c','synergy-d','ascent-e']){
        const ctx=await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce'}),p=await ctx.newPage(),issues=[];
        p.on('pageerror',e=>issues.push(e.message));await p.goto(url);await p.locator('[data-rx-campaign="14"]').click();
        const mode='seeded-p14-'+variant+'-v1';
        await p.locator('[data-rx-campaign-variant]').selectOption(mode);
        assert.equal(await p.locator('[data-rx-campaign="14"]').getAttribute('aria-pressed'),'true');
        assert.equal(await p.locator('.rx-app').getAttribute('data-rx-campaign-mode'),mode);
        for(const lang of ['it','en']){
            if(await p.locator('.rx-app').getAttribute('lang')!==lang)await p.getByRole('button',{name:'Language',exact:true}).click();
            const overflow=await p.locator('.rx-app').evaluate(a=>({app:a.scrollWidth-a.clientWidth,body:document.documentElement.scrollWidth-innerWidth}));
            assert.ok(overflow.app<=1&&overflow.body<=1,JSON.stringify({variant,lang,overflow}));
            await p.screenshot({path:'reactor-screenshots/variant-'+variant+'-320x568-'+lang+'.png',fullPage:true});
        }
        await openPractice(p);await p.locator('#rx-seed').fill('variant-browser-'+variant);await p.locator('[data-rx-research-start]').click();
        await p.locator('[data-rx-board]').waitFor();assert.equal(await p.locator('[data-rx-progress-phase]').count(),14);
        await p.locator('[data-rx-lane]:not(:disabled)').first().click();
        const raw=await p.evaluate(k=>localStorage.getItem(k),key),draft=JSON.parse(raw);
        assert.equal(draft.atlasMode,mode);assert.equal(draft.encounter.contract.campaignId,'reactor-p14-'+variant+'-v1');
        assert.equal(draft.encounter.energy.spent,1);await p.reload();await p.locator('[data-rx-resume]').click();
        assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),raw);assert.equal(await p.locator('.rx-app').getAttribute('data-rx-campaign-mode'),mode);assert.deepEqual(issues,[]);
        await ctx.close();
    }
    console.log('Experimental variants: explicit selector, IT/EN compact layout, actual start, paid launch and exact restore');
    // The exported snapshots come from a full real engine journal traversal
    // with deliberately prepared boards. These are stage-specific browser
    // fixtures, not a claim that a natural playthrough reached the boss.
    const finaleFixtures=JSON.parse(await readFile('reactor-finale-fixtures.json','utf8'));
    assert.equal(finaleFixtures.length,3);
    const finaleContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),fp=await finaleContext.newPage(),finaleErrors=[];
    fp.on('pageerror',e=>finaleErrors.push(e.message));
    const finaleRaw=()=>fp.evaluate(k=>localStorage.getItem(k),key);
    for(const [index,fixture] of finaleFixtures.entries()){
        await fp.goto(url);
        await fp.evaluate(({key,snapshot})=>localStorage.setItem(key,JSON.stringify(snapshot)),{key,snapshot:fixture.snapshot});
        await fp.reload();await fp.locator('[data-rx-resume]').click();
        const app=fp.locator('.rx-app'),panel=fp.locator('.rx-finale');
        assert.equal(await panel.getAttribute('data-rx-finale-stage'),String(index+1));
        assert.equal(await panel.locator('[data-rx-core-form]').getAttribute('data-rx-core-form'),String(index+1));
        assert.equal(await panel.getByRole('progressbar').count(),3);
        assert.equal(await fp.locator('[data-rx-finale-announcement]').count(),0);
        for(const [width,height] of [[320,568],[390,844],[844,390],[1280,800]]){
            await fp.setViewportSize({width,height});
            for(const lang of ['it','en']){
                if(await app.getAttribute('lang')!==lang)await fp.getByRole('button',{name:'Language',exact:true}).click();
                const metrics=await app.evaluate(a=>{a.scrollTop=0;const b=a.querySelector('[data-rx-board]'),p=a.querySelector('.rx-finale'),r=b.getBoundingClientRect();const essential=[...a.querySelectorAll('[data-rx-board],[data-rx-lane],[data-rx-reserve],[data-rx-laser],[data-rx-joker]')].map(e=>{const q=e.getBoundingClientRect();return {control:e.getAttribute('aria-label')??e.className,top:q.top,bottom:q.bottom,left:q.left,right:q.right};});return {app:a.scrollWidth-a.clientWidth,body:document.documentElement.scrollWidth-innerWidth,board:[r.width,r.height],panel:p.scrollWidth-p.clientWidth,essential};});
                assert.ok(metrics.app<=1&&metrics.body<=1&&metrics.panel<=1&&Math.abs(metrics.board[0]-metrics.board[1])<1,JSON.stringify({index,width,height,lang,metrics}));
                assert.equal(await panel.locator('[data-rx-finale-aspect]').count(),1);
                assert.equal(await app.locator('[data-rx-mission]').count(),1);
                assert.ok(metrics.essential.every(r=>r.left>=-1&&r.right<=width+1),JSON.stringify({index,width,height,lang,essential:metrics.essential}));
                if(width<height)assert.ok(metrics.essential.every(r=>r.top>=-1&&r.bottom<=height+1),JSON.stringify({index,width,height,lang,essential:metrics.essential}));
                await fp.screenshot({path:'reactor-screenshots/finale-stage-'+(index+1)+'-'+width+'x'+height+'-'+lang+'.png'});
            }
        }
        await fp.setViewportSize({width:390,height:844});
        await fp.locator('[data-rx-lane="'+fixture.lane+'"]').click();
        const saved=await finaleRaw(),draft=JSON.parse(saved);
        assert.equal(draft.encounter.finalBreaks.length,index+1);
        assert.equal(Object.hasOwn(draft,'finaleEvent'),false);
        if(index<2){
            assert.equal(await panel.getAttribute('data-rx-finale-break'),String(index+1));
            assert.equal(await fp.locator('[data-rx-finale-announcement]').count(),1);
            assert.equal(await panel.getAttribute('data-rx-finale-stage'),String(index+2));
            assert.equal(await fp.locator('[data-rx-extract]').count(),0);
        }else assert.ok(draft.encounter.portal,'Final portal must open');
        await fp.screenshot({path:'reactor-screenshots/finale-break-'+(index+1)+'-390x844.png'});
        await fp.reload();await fp.locator('[data-rx-resume]').click();
        assert.equal(await finaleRaw(),saved);
        assert.equal(await fp.locator('[data-rx-finale-announcement]').count(),0);
        assert.equal(await fp.locator('[data-rx-finale-break]').count(),0);
    }
    await fp.locator('[data-rx-extract]').click();await fp.locator('[data-rx-rare]').first().click();
    await fp.locator('[data-rx-victory=true]').waitFor();
    assert.equal(await fp.locator('[data-rx-cleared-count]').getAttribute('data-rx-cleared-count'),'14');
    assert.equal(await fp.locator('[data-rx-recap-phase][data-state=cleared]').count(),14);
    assert.equal(await fp.locator('[data-rx-reward-state]').getAttribute('data-rx-reward-state'),'pending');
    assert.equal(await fp.locator('[data-rx-conquest-recap]').getAttribute('data-rx-conquest-recap'),'preview');
    assert.equal(await fp.locator('[data-rx-conquest-unlock]').getAttribute('data-rx-conquest-unlock'),'preview');
    assert.equal(await fp.locator('[data-rx-conquest-recap-total]').innerText(),'1/72');
    await fp.screenshot({path:'reactor-screenshots/recap-victory-pending-390x844.png',fullPage:true});
    await fp.locator('[data-rx-claim-progress]').click();await fp.locator('[data-rx-receipt=claimed]').waitFor();
    assert.equal(await fp.locator('[data-rx-recap-balance]').count(),1);
    assert.equal(await fp.locator('[data-rx-conquest-recap]').getAttribute('data-rx-conquest-recap'),'earned');
    assert.equal(await fp.locator('[data-rx-conquest-unlock]').getAttribute('data-rx-conquest-unlock'),'earned');
    await fp.screenshot({path:'reactor-screenshots/recap-victory-claimed-390x844.png',fullPage:true});
    const claimedFinalRaw=await finaleRaw();await fp.reload();await fp.locator('[data-rx-resume]').click();
    assert.equal(await fp.locator('[data-rx-conquest-recap]').getAttribute('data-rx-conquest-recap'),'earned');
    assert.equal(await fp.locator('[data-rx-conquest-recap-total]').innerText(),'1/72');assert.equal(await finaleRaw(),claimedFinalRaw);
    assert.deepEqual(finaleErrors,[]);await finaleContext.close();
    // Actual earned receipt generated by the prepared full journal test.
    const oathReceipt=JSON.parse(await readFile('reactor-finale-earned.json','utf8')),oc=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),op=await oc.newPage();
    await op.goto(url);assert.equal(await op.locator('[data-rx-oath-select]').isDisabled(),true);assert.equal(await op.locator('[data-rx-oath-condition="scarcity"]').isDisabled(),true);
    await op.evaluate(r=>localStorage.setItem('qdrop_reactor_receipt_v1:'+r.runId,JSON.stringify(r)),oathReceipt);
    await op.reload();assert.equal(await op.locator('[data-rx-oath-select]').isEnabled(),true);
    await op.locator('[data-rx-oath-select]').click();assert.equal(await op.locator('[data-rx-oath-select]').getAttribute('aria-pressed'),'true');
    await op.locator('[data-rx-oath-condition="scarcity"]').click();assert.equal(await op.locator('[data-rx-oath-rank]').getAttribute('data-rx-oath-rank'),'2');
    assert.equal(await op.locator('[data-rx-oath-record]').count(),3);
    await op.locator('[data-rx-oath-select]').click();assert.equal(await op.locator('[data-rx-oath-rank]').getAttribute('data-rx-oath-rank'),'1');
    await op.locator('[data-rx-oath-select]').click();assert.equal(await op.locator('[data-rx-oath-rank]').getAttribute('data-rx-oath-rank'),'2');
    await op.screenshot({path:'reactor-screenshots/oath-unlocked-390x844.png',fullPage:true});
    await op.locator('[data-rx-research-start]').click();await op.locator('[data-rx-board]').waitFor();
    assert.equal(await op.locator('[data-rx-active-oath]').count(),1);
    const oathDraft=JSON.parse(await op.evaluate(k=>localStorage.getItem(k),key));
    assert.equal(oathDraft.atlasMode,'seeded-p14-dual-oath-v1');
    assert.equal(oathDraft.encounter.contract.campaignId,'reactor-p14-dual-oath-v1');
    await op.reload();await op.locator('[data-rx-resume]').click();assert.equal(await op.locator('[data-rx-active-oath]').count(),1);
    await oc.close();console.log('Void oath: locked fresh profile, earned finale receipt unlock, real start and restore');
    const ascentReceipt=JSON.parse(await readFile('reactor-ascent-earned.json','utf8')),ac=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),ap=await ac.newPage();
    await ap.goto(url);
    await ap.evaluate(r=>localStorage.setItem('qdrop_reactor_receipt_v1:'+r.runId,JSON.stringify(r)),ascentReceipt);
    await ap.reload();assert.equal(await ap.locator('[data-rx-oath-select]').isDisabled(),true);
    await ap.locator('[data-rx-campaign="14"]').click();
    await ap.locator('[data-rx-campaign-variant]').selectOption('seeded-p14-ascent-e-v1');
    assert.equal(await ap.locator('[data-rx-oath-family]').getAttribute('data-rx-oath-family'),'ascent');
    assert.equal(await ap.locator('[data-rx-oath-select]').isEnabled(),true);
    assert.equal(await ap.locator('[data-rx-conquest-total]').innerText(),'1/90');
    await ap.locator('[data-rx-conquest-atlas] summary').click();
    assert.equal(await ap.locator('[data-rx-conquest-configuration]').count(),18);
    assert.equal(await ap.locator('[data-rx-conquest-mark]').count(),90);
    assert.equal(await ap.locator('[data-rx-conquest-mark][data-earned=true]').count(),1);
    await ap.screenshot({path:'reactor-screenshots/ascent-conquest-atlas-390x844.png',fullPage:true});
    await ap.locator('[data-rx-conquest-atlas] summary').click();
    await ap.locator('[data-rx-oath-condition="compression"]').click();
    assert.equal(await ap.locator('[data-rx-oath-condition="compression"]').getAttribute('aria-pressed'),'true');
    await ap.locator('[data-rx-oath-select]').click();
    assert.equal(await ap.locator('[data-rx-oath-condition="compression"]').getAttribute('aria-pressed'),'false');
    await ap.locator('[data-rx-oath-condition="scarcity"]').click();
    assert.equal(await ap.locator('[data-rx-oath-rank]').getAttribute('data-rx-oath-rank'),'2');
    await ap.screenshot({path:'reactor-screenshots/ascent-oath-unlocked-390x844.png',fullPage:true});
    await ap.locator('[data-rx-research-start]').click();await ap.locator('[data-rx-board]').waitFor();
    const ascentRaw=await ap.evaluate(k=>localStorage.getItem(k),key);
    assert.equal(JSON.parse(ascentRaw).atlasMode,'seeded-p14-ascent-dual-v1');
    await ap.reload();await ap.locator('[data-rx-resume]').click();
    assert.equal(await ap.locator('[data-rx-active-oath]').count(),1);
    assert.equal(await ap.evaluate(k=>localStorage.getItem(k),key),ascentRaw);
    await ac.close();
    const ec=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),ep=await ec.newPage();
    const ascentTerminalRaw=await readFile('reactor-ascent-terminal.json','utf8');
    await ep.goto(url);
    await ep.evaluate(({raw,receipt,key})=>{localStorage.setItem(key,raw);localStorage.setItem('qdrop_reactor_receipt_v1:'+receipt.runId,JSON.stringify(receipt));},{raw:ascentTerminalRaw,receipt:ascentReceipt,key});
    await ep.reload();await ep.locator('[data-rx-resume]').click();
    await ep.locator('[data-rx-echo-start]').click();
    await ep.locator('[data-rx-echo-stage="1"]').waitFor();
    assert.equal(await ep.locator('[data-rx-board]').count(),1);
    assert.equal(await ep.locator('[data-rx-reserve]').count(),1);
    assert.equal(await ep.evaluate(k=>localStorage.getItem(k),key),ascentTerminalRaw);
    const echoRaw=await ep.evaluate(()=>localStorage.getItem('qdrop_reactor_echo_run_v1'));
    await ep.screenshot({path:'reactor-screenshots/echo-arena-390x844.png',fullPage:true});
    await ep.locator('[data-rx-echo-pause]').click();
    await ep.locator('[data-rx-echo-resume]').click();
    await ep.locator('[data-rx-echo-stage="1"]').waitFor();
    assert.equal(await ep.evaluate(()=>localStorage.getItem('qdrop_reactor_echo_run_v1')),echoRaw);
    assert.equal(await ep.evaluate(k=>localStorage.getItem(k),key),ascentTerminalRaw);
    await ec.close();
    const arc=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'}),arp=await arc.newPage();
    await arp.goto(url);
    const echoRecordRaw=await readFile('reactor-echo-record.json','utf8');
    await arp.evaluate(({r,raw})=>{localStorage.setItem('qdrop_reactor_receipt_v1:'+r.runId,JSON.stringify(r));localStorage.setItem('qdrop_reactor_echo_record_v1:'+r.runId,raw);},{r:ascentReceipt,raw:echoRecordRaw});
    await arp.reload();await arp.locator('[data-rx-echo-archive] > summary').click();
    assert.equal(await arp.locator('[data-rx-echo-record-group="reactor-echo-v1"]').count(),1);
    await arp.locator('[data-rx-echo-record="victory"] > summary').click();
    assert.equal(await arp.locator('.rx-echo-record-stage').count(),3);
    await arp.screenshot({path:'reactor-screenshots/echo-archive-390x844.png',fullPage:true});
    await arc.close();
    console.log('Echo B: actual claimed source, inherited arena, reserve and independent exact resume');
    console.log('Ascent oaths: isolated earned rights, combined start and exact restore');
    console.log('Entropy Core: all 3 real committed barrier actions on prepared snapshots, 24 responsive IT/EN stage screenshots, no transition replay on restore');
}finally{await browser?.close();server.kill();}
