import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const trimmed=(process.env.VITE_BASE_PATH||'/q-drop/').split('/').filter(Boolean).join('/');
const base=trimmed?'/'+trimmed+'/':'/';
const url='http://127.0.0.1:4197'+base;
const key='qdrop_reactor_v5_draft_m1';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4197',...(process.env.QDROP_PREVIEW_DIST?['--outDir',process.env.QDROP_PREVIEW_DIST]:[])],{stdio:'inherit'});
let browser;
try{
    for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{/* startup */}await new Promise(r=>setTimeout(r,250));}
    browser=await chromium.launch();
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    const app=page.locator('[data-rx-early-access=true]');
    await app.waitFor();
    await mkdir('reactor-arena-qa',{recursive:true});
    assert.equal(await app.getAttribute('data-rx-campaign-mode'),'seeded-p14-ascent-e-v1');
    assert.equal(await app.getAttribute('data-rx-campaign-length'),'14');

    // Check the visible viewport and actual hit targets; a clipped button can
    // have a valid rectangle even when a sibling covers it.
    async function checkFlightControls(p){
        const geometry=await p.evaluate(()=>{
            const app=document.querySelector('.rx-app'),view=window.visualViewport;
            const controls=[...app.querySelectorAll('.rx-arena button,.rx-arena-tools button')].filter(e=>e.getClientRects().length);
            const obscured=controls.filter(e=>{
                const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
                return r.left<-.5||r.top<-.5||r.right>view.width+.5||r.bottom>view.height+.5||
                    !e.contains(document.elementFromPoint(x,y));
            }).map(e=>e.outerHTML.slice(0,95));
            return {overflow:app.scrollHeight-app.clientHeight,page:document.scrollingElement.scrollHeight-innerHeight,
                width:document.querySelector('[data-rx-board]').getBoundingClientRect().width,obscured};
        });
        assert.ok(geometry.overflow<=1&&geometry.page<=1&&geometry.width>=140&&!geometry.obscured.length,
            'flight controls inaccessible '+JSON.stringify([p.viewportSize(),geometry]));
    }

    async function chooseExpedition(p){
        await p.locator('[data-rx-home-primary]').click();
        if(await p.locator('[data-rx-story-skip]').count())await p.locator('[data-rx-story-skip]').click();
        await p.locator('[data-rx-onboarding-skip], [data-rx-research-start]').first().waitFor();
        if(await p.locator('[data-rx-onboarding-skip]').count())await p.locator('[data-rx-onboarding-skip]').click();
        await p.locator('[data-rx-research-start]').waitFor();
    }
    // Short portrait, landscape and desktop must all expose every station action.
    for(const viewport of [{width:320,height:568},{width:740,height:360},{width:1366,height:768}]){
        await page.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await app.getAttribute('lang')!==lang)await page.getByRole('button',{name:'Language',exact:true}).click();
            await page.evaluate(()=>document.fonts.ready);
            assert.ok(await app.evaluate(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1),'station overflow '+JSON.stringify(viewport)+' '+lang);
            for(const control of await page.locator('.rx-header-actions :is(a,button):visible,[data-rx-station] button:visible').all()){
                const r=await control.boundingBox();
                assert.ok(r&&r.height>=44&&r.y>=0&&r.y+r.height<=viewport.height+1,'unreachable station control '+await control.innerText());
            }
        }
    }
    // Public selectors and the primary action must work independently of SW.
    for(const viewport of [{width:320,height:640},{width:360,height:740},{width:390,height:844}]){
        await page.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await app.getAttribute('lang')!==lang)await page.getByRole('button',{name:'Language',exact:true}).click();
            await page.locator('[data-rx-station]').waitFor();
            assert.equal(await page.locator('[data-rx-station]').getAttribute('data-rx-station-action'),'first');
            await page.evaluate(()=>document.fonts.ready);
            for(const selector of ['[data-rx-home-primary]','[data-rx-story-open]','[data-rx-station-training]','[data-rx-research-open]','[data-rx-panel-open=mastery-archive]','[data-rx-panel-open=help]','[data-rx-panel-open=station-settings]']){
                const el=page.locator(selector),rect=await el.boundingBox();
                assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=viewport.height+1&&rect.height>=44,'station control outside viewport '+viewport.width+' '+lang+' '+selector+' '+JSON.stringify(rect));
                assert.ok(await el.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'station control covered '+selector);
            }
            assert.ok(await app.evaluate(e=>e.scrollHeight<=e.clientHeight+3),'station scroll overflow');
            const tileLayout=await page.locator('.genesis-destinations button:visible').evaluateAll(nodes=>nodes.map(el=>{
                const r=el.getBoundingClientRect(),labels=[...el.querySelectorAll('strong,small')].map(n=>({text:n.textContent,rect:n.getBoundingClientRect().toJSON(),scroll:n.scrollWidth,width:n.clientWidth}));
                return {text:el.innerText,rect:r.toJSON(),labels};
            }));
            for(const tile of tileLayout)for(const label of tile.labels){
                assert.ok(label.rect.left>=tile.rect.left-1&&label.rect.right<=tile.rect.right+1&&label.scroll<=label.width+1,'station label clipped '+viewport.width+' '+lang+' '+JSON.stringify(tile));
            }
            assert.equal(await page.locator('[data-rx-choice=configuration]').count(),0);
            assert.equal(await page.locator('[data-rx-research-start]').count(),0);
            await page.screenshot({path:'reactor-arena-qa/station-'+viewport.width+'-'+lang+'.png'});
            assert.equal(await page.locator('select:visible').count(),0);
            await page.locator('[data-rx-panel-open=station-settings]').click();
            const preferences=page.locator('dialog[open][data-rx-panel=station-settings]');
            assert.equal(await preferences.locator('.rx-setting-row:visible').count(),4);
            const classic=preferences.locator('.rx-classic-setting a'), note=preferences.locator('.rx-classic-setting p');
            const classicBox=await classic.boundingBox(), noteBox=await note.boundingBox();
            assert.ok(classicBox&&noteBox&&classicBox.y+classicBox.height<=noteBox.y,'Classic link covers its save note');
            await page.keyboard.press('Escape');
            assert.ok(await page.locator('[data-rx-panel-open=station-settings]').evaluate(e=>e===document.activeElement));
            await page.locator('[data-rx-panel-open=help]').click();
            const guide=page.locator('dialog[open][data-rx-panel=help]');
            await guide.waitFor();
            assert.ok(await guide.locator('.rx-quick-guide p').count()>=7);
            await guide.locator('[data-rx-guide-page=rules]').click();
            assert.ok(await guide.locator('.rx-guide-rules').isVisible());
            await guide.locator('[data-rx-guide-page=tiles]').click();
            assert.equal(await guide.locator('[data-rx-field-help]:visible').count(),10);
            // The station dialog is nested in a home tile. Navigation image
            // sizing must not leak into its field specimens (owner screenshot).
            for(const article of await guide.locator('[data-rx-field-help]').all()){
                const field=await article.getAttribute('data-rx-field-help');
                assert.equal(await article.locator('.qdrop-field-current,.qdrop-stasis-brake').count(),0,'guide must be static '+field);
                const image=article.locator('.qdrop-floor-inlay>img');
                if(field!=='ice'){
                    assert.equal(await image.count(),1);
                    const geometry=await image.evaluate(async img=>{await img.decode();const a=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect();return {w:a.width,h:a.height,pw:p.width,ph:p.height,dx:a.x-p.x,dy:a.y-p.y,natural:img.naturalWidth};});
                    assert.ok(geometry.natural>0&&geometry.w>=35&&Math.abs(geometry.w-geometry.pw)<1&&Math.abs(geometry.h-geometry.ph)<1&&Math.abs(geometry.dx)<1&&Math.abs(geometry.dy)<1,'field image clipped or off-center '+field+' '+JSON.stringify(geometry));
                }
                const mark=article.locator('.qdrop-field-mark');
                assert.ok(await mark.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>4&&r.height>4&&getComputedStyle(e).display!=='none';}),'missing field identification '+field);
                if(viewport.width===390&&lang==='it')await article.screenshot({path:'reactor-arena-qa/field-guide-'+field+'.png'});
            }
            const closeIcon=guide.locator('header button svg');
            assert.ok(await closeIcon.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=18&&getComputedStyle(e).display!=='none';}),'guide close icon leaked home arrow rules');
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
            await page.keyboard.press('Escape');await guide.waitFor({state:'hidden'});
            const beforeMastery=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('qdrop')).sort()));
            await page.locator('[data-rx-panel-open=mastery-archive]').click();
            const journal=page.locator('dialog[open][data-rx-panel=mastery-archive]');await journal.waitFor();
            await journal.locator('[data-rx-mastery-tab=mastery]').click();
            const cores=journal.locator('[data-rx-mastery-core]');assert.equal(await cores.count(),6);
            for(let i=0;i<6;i++){
                const core=cores.nth(i),id=await core.getAttribute('data-rx-mastery-core');
                await core.click();
                assert.equal(await journal.locator('[data-rx-mastery-inspected]').getAttribute('data-rx-mastery-inspected'),id);
                assert.equal(await journal.locator('.rx-mastery-milestones article').count(),3);
                assert.equal(await journal.locator('.rx-mastery-configuration-list article').count(),3);
            }
            await journal.screenshot({path:'reactor-arena-qa/mastery-'+viewport.width+'-'+lang+'.png'});
            await journal.locator('[data-rx-mastery-tab=archive]').click();
            assert.equal(await journal.locator('[data-rx-archive-config]').count(),3);
            await journal.screenshot({path:'reactor-arena-qa/archive-'+viewport.width+'-'+lang+'.png'});
            assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('qdrop')).sort())),beforeMastery,'mastery inspection mutated saves');
            await page.keyboard.press('Escape');await journal.waitFor({state:'hidden'});
            assert.equal(await page.locator('[data-rx-panel-open=mastery-archive]').evaluate(e=>e===document.activeElement),true);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
            await chooseExpedition(page);
            const start=await page.locator('[data-rx-research-start]').boundingBox();
            assert.ok(start&&start.y>=0&&start.y+start.height<=viewport.height,'preparation CTA outside viewport '+viewport.width+' '+lang);
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
            await page.screenshot({path:'reactor-arena-qa/preflight-'+viewport.width+'-'+lang+'.png'});
            await page.locator('[data-rx-choice=configuration]').click();
            const sheet=page.locator('dialog[open]');
            await sheet.waitFor();
            assert.equal(await sheet.locator('[data-rx-choice-option]').count(),18);
            for(const card of await sheet.locator('[data-rx-choice-option]').all())assert.ok((await card.locator('.rx-choice-text small').last().innerText()).length>25);
            const contained=await sheet.locator('[data-rx-choice-option]').evaluateAll(cards=>cards.every(card=>{
                const rect=card.getBoundingClientRect();
                return [...card.querySelectorAll('.rx-choice-art,.rx-choice-text')].every(el=>{
                    const r=el.getBoundingClientRect();
                    return r.top>=rect.top&&r.bottom<=rect.bottom+1&&r.left>=rect.left&&r.right<=rect.right+1;
                });
            }));
            assert.ok(contained,'a specialization spills into another card at '+viewport.width+' '+lang);
            assert.equal(await sheet.locator('.rx-option-group').first().locator(':disabled').count(),0);
            await sheet.locator('[data-rx-choice-option]').last().scrollIntoViewIfNeeded();
            const close=sheet.locator('.rx-choice-sheet > header button');
            assert.ok(await close.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'close hidden below choice list');
            assert.ok(await sheet.locator('[data-locked=true]:disabled').count()>0);
            await page.keyboard.press('Escape');
            await sheet.waitFor({state:'hidden'});
            await page.locator('[data-rx-choice=preparation]').click();
            await sheet.waitFor();await sheet.locator('[data-rx-choice-option=none]').click();
            await sheet.waitFor({state:'hidden'});
            await page.locator('[data-rx-station-back]').click();
        }
    }
    // Prepared valid visual-only fixture: not evidence of natural field spawn.
    // Test the production Board with VFX on, both empty and covered terrain.
    if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1'){
        const terrainRaw=await readFile('reactor-terrain-visual.json','utf8');
        const terrainContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference',serviceWorkers:'block'});
        const terrainPage=await terrainContext.newPage();terrainPage.on('pageerror',e=>errors.push(e.message));await terrainPage.goto(url);
        await terrainPage.evaluate(({key,terrainRaw})=>localStorage.setItem(key,terrainRaw),{key,terrainRaw});
        await terrainPage.reload();await terrainPage.locator('[data-rx-station-action=resume]').waitFor();
        await terrainPage.locator('[data-rx-home-primary]').click();await terrainPage.locator('[data-rx-board]').waitFor();
        assert.equal(await terrainPage.locator('.rx-app').getAttribute('data-vfx'),'on');
        for(const viewport of [{width:320,height:640},{width:390,height:844}]){
            await terrainPage.setViewportSize(viewport);
            const fields=terrainPage.locator('[data-rx-board] .qdrop-field');
            assert.equal(await fields.count(),9);
            for(const field of await fields.all()){
                const type=await field.getAttribute('data-field');
                const image=field.locator('.qdrop-floor-inlay>img');
                const geometry=await image.evaluate(async img=>{await img.decode();const a=img.getBoundingClientRect(),p=img.parentElement.getBoundingClientRect();return {w:a.width,h:a.height,pw:p.width,ph:p.height,dx:a.x-p.x,dy:a.y-p.y,natural:img.naturalWidth};});
                assert.ok(geometry.natural>0&&Math.abs(geometry.w-geometry.pw)<1&&Math.abs(geometry.h-geometry.ph)<1&&Math.abs(geometry.dx)<1&&Math.abs(geometry.dy)<1,'board image misaligned '+type+' '+JSON.stringify(geometry));
                const rim=field.locator('.qdrop-floor-rim');
                assert.ok(await rim.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>5&&r.height>5;}),'missing rim '+type);
                if(['stasis','repulsor'].includes(type))assert.equal(await field.locator('.qdrop-field-current').evaluate(e=>getComputedStyle(e).backgroundImage.startsWith('radial-gradient')),true);
            }
            assert.equal(await terrainPage.locator('[data-rx-board] .qdrop-field[data-covered=true]').count(),1);
            assert.equal(await terrainPage.locator('[data-rx-board] .qdrop-field[data-covered=true] .qdrop-field-current').evaluate(e=>getComputedStyle(e).display),'none');
            const seated=await terrainPage.locator('[data-rx-cell]:has(.qdrop-piece-unit[data-seated])').evaluate(cell=>{
                const well=cell.getBoundingClientRect();
                const face=cell.querySelector('.qdrop-piece-face').getBoundingClientRect();
                const rim=cell.querySelector('.qdrop-floor-rim').getBoundingClientRect();
                return face.top>=well.top+1&&face.bottom<=rim.top&&face.left>=well.left&&face.right<=well.right&&Math.abs(face.width-face.height)<1;
            });
            assert.ok(seated,'covered piece clipped or overlapping its field indicator at '+viewport.width);
            await terrainPage.screenshot({path:'reactor-arena-qa/terrain-board-'+viewport.width+'.png'});
        }
        assert.equal(await terrainPage.evaluate(k=>localStorage.getItem(k),key),terrainRaw,'rendering changed prepared board');
        await terrainContext.close();
    }
    // Real first-time prologue and read-only journal across languages.
    const storyContext=await browser.newContext({viewport:{width:320,height:640},reducedMotion:'reduce',serviceWorkers:'block'});
    const storyPage=await storyContext.newPage();await storyPage.goto(url);
    const storyKey='qdrop_genesis_story_v1';
    const storyBytes=()=>storyPage.evaluate(k=>JSON.stringify(Object.entries(localStorage).filter(([id])=>id!==k).sort()),storyKey);
    await storyPage.locator('[data-rx-home-primary]').click();
    await storyPage.locator('[data-rx-story=intro-lume]').waitFor();
    const beforeStory=await storyBytes();
    const audioToggle=storyPage.locator('[data-rx-story-sound]');
    assert.equal(await audioToggle.getAttribute('aria-pressed'),'false');
    await audioToggle.click();assert.equal(await audioToggle.getAttribute('aria-pressed'),'true');
    await audioToggle.click();assert.equal(await audioToggle.getAttribute('aria-pressed'),'false');
    for(let frame=0;frame<4;frame++){
        const expected=['intro-lume','intro-signal','intro-signal','intro-choice'][frame];
        await storyPage.locator('[data-rx-story='+expected+']').waitFor();
        for(const viewport of [{width:320,height:640},{width:390,height:844}]){
            await storyPage.setViewportSize(viewport);
            for(const lang of ['it','en']){
                if(await storyPage.locator('.rx-app').getAttribute('lang')!==lang)await storyPage.getByRole('button',{name:'Language',exact:true}).click();
                await storyPage.locator('.rx-app').evaluate(e=>{e.scrollTop=0;});
                for(const selector of ['[data-rx-story-next]','[data-rx-story-skip]','[data-rx-story-leave]','[data-rx-story-sound]']){
                    const r=await storyPage.locator(selector).boundingBox();
                    assert.ok(r&&r.height>=44&&r.y>=0&&r.y+r.height<=viewport.height+1&&r.x>=0&&r.x+r.width<=viewport.width+1,'story control outside viewport '+selector+' '+frame+' '+viewport.width+' '+lang+' '+JSON.stringify(r));
                }
                await storyPage.locator('.genesis-story-frame>img').evaluate(img=>img.decode());
                assert.equal(await storyPage.locator('.genesis-story-frame>img').evaluate(img=>img.complete&&img.naturalWidth>0),true);
                const speaker=frame===1?'signal':'ione';
                assert.equal(await storyPage.locator('[data-rx-story-speaker]').getAttribute('data-rx-story-speaker'),speaker);
                if(speaker==='ione'){
                    const portrait=storyPage.locator('[data-rx-story-portrait=ione]');
                    await portrait.waitFor();
                    await portrait.evaluate(img=>img.decode());
                    assert.ok(await portrait.evaluate(img=>img.naturalWidth>=200&&img.getBoundingClientRect().width>=44));
                }else assert.equal(await storyPage.locator('[data-rx-story-portrait]').count(),0);
                await storyPage.screenshot({path:'reactor-arena-qa/prologue-'+frame+'-'+viewport.width+'-'+lang+'.png'});
            }
        }
        await storyPage.locator('[data-rx-story-next]').click();
    }
    await storyPage.locator('[data-rx-onboarding]').waitFor();
    assert.equal(await storyPage.evaluate(k=>JSON.parse(localStorage.getItem(k)).intro,storyKey),'seen');
    assert.equal(await storyPage.evaluate(k=>localStorage.getItem(k),key),null);
    // Language changes are intentional settings writes; all other profile/run keys remain untouched.
    assert.equal(JSON.stringify(JSON.parse(await storyBytes()).filter(([k])=>k!=='qdrop_settings_save')),JSON.stringify(JSON.parse(beforeStory).filter(([k])=>k!=='qdrop_settings_save')));
    await storyPage.locator('[data-rx-station-back]').click();
    const beforeDirectPractice=await storyBytes();
    await storyPage.locator('[data-rx-station-training]').click();await storyPage.locator('[data-rx-training=launch]').waitFor();
    await storyPage.locator('[data-rx-training-skip]').click();await storyPage.locator('[data-rx-station]').waitFor();
    assert.equal(await storyBytes(),beforeDirectPractice);
    await storyPage.locator('[data-rx-story-open]').click();
    await storyPage.locator('[data-rx-story-journal]').waitFor();
    assert.equal(await storyPage.locator('[data-rx-story-new]').count(),0);
    assert.equal(await storyPage.locator('[data-rx-story-archive]').count(),0);
    await storyPage.locator('[data-rx-story-replay]').click();await storyPage.locator('[data-rx-story=intro-lume]').waitFor();
    await storyPage.locator('[data-rx-story-skip]').click();await storyPage.locator('[data-rx-story-journal]').waitFor();
    assert.equal(await storyPage.evaluate(k=>JSON.parse(localStorage.getItem(k)).intro,storyKey),'seen');
    await storyContext.close();
    // Real earned Ascent E terminal fixture: new plot stays unavailable
    // until the actual canonical receipt is claimed. Then read every beat
    // through the production dialogue UI without changing the saved run.
    if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1'){
        const earned=JSON.parse(await readFile('reactor-ascent-earned.json','utf8'));
        const terminal=await readFile('reactor-ascent-terminal.json','utf8');
        const plotContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
        const plot=await plotContext.newPage();plot.on('pageerror',e=>errors.push(e.message));await plot.goto(url);
        const receiptKey='qdrop_reactor_receipt_v1:'+earned.runId;
        await plot.evaluate(({key,terminal})=>localStorage.setItem(key,terminal),{key,terminal});
        await plot.reload();await plot.locator('[data-rx-station-action=claim]').waitFor();
        await plot.locator('[data-rx-story-open]').click();await plot.locator('[data-rx-story-journal]').waitFor();
        assert.equal(await plot.locator('[data-rx-story-new]').count(),0);
        await plot.locator('[data-rx-station-back]').click();await plot.locator('[data-rx-home-primary]').click();
        await plot.locator('[data-rx-claim-progress]').click();await plot.locator('[data-rx-receipt=claimed]').waitFor();
        assert.deepEqual(JSON.parse(await plot.evaluate(k=>localStorage.getItem(k),receiptKey)),earned);
        await plot.locator('[data-rx-return-station]').click();await plot.locator('[data-rx-station-action=result]').waitFor();
        assert.equal(await plot.locator('[data-rx-story-open]').getAttribute('data-story-new'),'true');
        await plot.locator('[data-rx-story-open]').click();await plot.locator('[data-rx-story-new=fracture-contact]').waitFor();
        const protectedBytes=()=>plot.evaluate(k=>JSON.stringify(Object.entries(localStorage).filter(([id])=>id!==k).sort()),storyKey);
        const baseline=await protectedBytes(),readIds=[],speakerIds=new Set(),artIds=new Set();
        for(let i=0;i<35;i++){
            const item=plot.locator('[data-rx-story-new]');await item.waitFor();
            const id=await item.getAttribute('data-rx-story-new');assert.ok(!readIds.includes(id));readIds.push(id);
            await item.click();await plot.locator('[data-rx-story='+id+']').waitFor();
            for(let j=0;j<3;j++){
                const speaker=await plot.locator('[data-rx-story-speaker]').getAttribute('data-rx-story-speaker');
                speakerIds.add(speaker);
                const frame=plot.locator('.genesis-story-frame');
                const artId=await frame.getAttribute('data-story-art');
                const picture=frame.locator(':scope > img');
                const decoded=await picture.evaluate(async img=>{await img.decode();return {width:img.naturalWidth,height:img.naturalHeight,src:img.currentSrc};});
                assert.ok(decoded.width>0&&decoded.height>0,'unloaded story image '+id);
                if(['fracture','forge','probability','entropy'].includes(artId)){
                    assert.ok(decoded.width>=1200&&decoded.height>=700,'sector panorama lost native resolution '+artId);
                    assert.ok(decoded.src.includes(artId+'-cinematic')&&decoded.src.endsWith('.webp'),'sector did not use dedicated raster '+artId);
                }
                for(const selector of ['[data-rx-story-next]','[data-rx-story-skip]','[data-rx-story-leave]','[data-rx-story-sound]']){
                    const r=await plot.locator(selector).boundingBox();
                    assert.ok(r&&r.height>=44&&r.y>=0&&r.y+r.height<=845&&r.x>=0&&r.x+r.width<=391,'story control outside 390px viewport '+id+' '+selector);
                }
                if(!artIds.has(artId)){
                    artIds.add(artId);
                    await plot.screenshot({path:'reactor-arena-qa/story-environment-'+artId+'.png'});
                }
                if(['ione','vela','nadir','sera'].includes(speaker)){
                    const portrait=plot.locator('[data-rx-story-portrait='+speaker+']');
                    await portrait.evaluate(img=>img.decode());
                    assert.ok(await portrait.evaluate(img=>img.naturalWidth>=240&&img.naturalHeight>=240));
                }else assert.equal(await plot.locator('[data-rx-story-portrait]').count(),0);
                if(['fracture-contact','forge-origin','sea-name','entropy-answer'].includes(id)&&j===0)
                    await plot.screenshot({path:'reactor-arena-qa/story-earned-'+id+'.png'});
                const next=plot.locator('[data-rx-story-next]');
                const finishing=await next.innerText().then(s=>/Concludi|Finish/.test(s));
                await next.click();
                if(finishing){await plot.locator('[data-rx-story-journal]').waitFor();break;}
            }
            await plot.locator('[data-rx-story-journal]').waitFor();
        }
        assert.equal(readIds[0],'fracture-contact');assert.equal(readIds.at(-1),'entropy-echo');
        assert.equal(await plot.locator('[data-rx-story-new]').count(),0);
        assert.equal(await plot.locator('[data-rx-story-archive]').count(),35);
        assert.deepEqual(await plot.locator('[data-rx-story-chapter]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-rx-story-chapter'))),['fracture','forge','probability','entropy']);
        assert.equal(await plot.locator('[data-rx-story-archive-count]').getAttribute('data-rx-story-archive-count'),'35');
        assert.equal(await plot.locator('[data-rx-story-chapter-toggle=entropy]').getAttribute('aria-expanded'),'true');
        await plot.locator('[data-rx-story-chapter-toggle=fracture]').click();
        assert.equal(await plot.locator('[data-rx-story-chapter-toggle=fracture]').getAttribute('aria-expanded'),'true');
        assert.equal(await plot.locator('[data-rx-story-chapter-toggle=entropy]').getAttribute('aria-expanded'),'false');
        assert.equal(await plot.locator('[data-rx-story-archive=fracture-contact]').isVisible(),true);
        assert.equal(await plot.locator('[data-rx-story-archive=entropy-answer]').isVisible(),false);
        await plot.screenshot({path:'reactor-arena-qa/story-journal-complete.png'});
        await plot.locator('[data-rx-story-chapter-toggle=fracture]').click();
        assert.equal(await plot.locator('[data-rx-story-archive=fracture-contact]').isVisible(),false);
        assert.equal(await protectedBytes(),baseline);
        assert.deepEqual([...speakerIds].sort(),['core','ione','nadir','sera','signal','vela']);
        assert.deepEqual([...artIds].sort(),['entropy','forge','fracture','lume','probability','signal','workshop']);
        assert.equal(await protectedBytes(),baseline,'story dialogue changed non-story storage');
        assert.equal(await plot.evaluate(k=>localStorage.getItem(k),key),terminal);
        await plot.reload();await plot.locator('[data-rx-story-open]').click();
        await plot.locator('[data-rx-story-archive=entropy-answer]').click();await plot.locator('[data-rx-story=entropy-answer]').waitFor();
        await plot.locator('[data-rx-story-skip]').click();await plot.locator('[data-rx-story-journal]').waitFor();
        assert.equal(await plot.locator('[data-rx-story-archive]').count(),35);
        assert.equal(await protectedBytes(),baseline);
        await plotContext.close();
    }
    // Real Web Audio transport: no autoplay and no gameplay storage writes.
    const musicContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    await musicContext.addInitScript(()=>{
        window.qdropMusicQA={starts:0,stops:0};
        const p=AudioBufferSourceNode.prototype,start=p.start,stop=p.stop;
        p.start=function(...args){window.qdropMusicQA.starts++;return start.apply(this,args);};
        p.stop=function(...args){window.qdropMusicQA.stops++;return stop.apply(this,args);};
    });
    const musicPage=await musicContext.newPage();await musicPage.goto(url);
    const audioCounts=()=>musicPage.evaluate(()=>({...window.qdropMusicQA}));
    assert.deepEqual(await audioCounts(),{starts:0,stops:0});
    const beforeMusic=await musicPage.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
    await musicPage.locator('[data-rx-panel-open=station-settings]').click();
    const musicControl=musicPage.locator('[data-rx-music]');
    assert.equal(await musicControl.getAttribute('aria-pressed'),'false');
    await musicControl.click();await musicPage.waitForFunction(()=>window.qdropMusicQA.starts===1);
    assert.equal(await musicControl.getAttribute('aria-pressed'),'true');
    assert.equal(await musicPage.locator('.rx-app').getAttribute('data-rx-music-theme'),'station');
    await musicControl.click();await musicPage.waitForFunction(()=>window.qdropMusicQA.stops>=1);
    assert.equal(await musicControl.getAttribute('aria-pressed'),'false');
    assert.equal(await musicPage.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),beforeMusic);
    await musicContext.close();
    // Guided onboarding uses a separate fresh context, no real draft.
    const guidedContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    const guided=await guidedContext.newPage();await guided.goto(url);
    const cursorKey='qdrop_genesis_training_v1';
    const actual=()=>guided.evaluate(k=>JSON.parse(localStorage.getItem(k)),cursorKey);
    await guided.locator('[data-rx-home-primary]').click();await guided.locator('[data-rx-story-skip]').click();await guided.locator('[data-rx-onboarding-start]').click();
    await guided.locator('[data-rx-training=launch]').waitFor();
    assert.equal((await actual()).status,'active');
    await guided.locator('[data-rx-lane="1"]').click();await guided.locator('[data-rx-training-next]').click();
    await guided.locator('[data-rx-training=merge]').waitFor();assert.equal((await actual()).index,1);
    await guided.reload();await guided.locator('[data-rx-home-primary]').click();await guided.locator('[data-rx-onboarding-start]').click();
    await guided.locator('[data-rx-training=merge]').waitFor();
    await guided.locator('[data-rx-training-skip]').click();await guided.locator('[data-rx-home-primary]').click();await guided.locator('[data-rx-onboarding-skip]').click();
    await guided.locator('[data-rx-research-start]').waitFor();assert.equal((await actual()).status,'skipped');
    assert.equal(await guided.evaluate(k=>localStorage.getItem(k),key),null);
    await guided.locator('[data-rx-station-back]').click();await guided.locator('[data-rx-panel-open=station-settings]').click();await guided.locator('[data-rx-training-replay]').click();
    await guided.locator('[data-rx-training=launch]').waitFor();assert.equal((await actual()).status,'skipped');
    await guidedContext.close();
    // Optional real-engine training: complete every lesson through actual
    // controls in both languages and verify exact player-storage isolation.
    for(const viewport of [{width:320,height:640},{width:390,height:844}]){
        await page.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await app.getAttribute('lang')!==lang)await page.getByRole('button',{name:'Language',exact:true}).click();
            const before=await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
            await page.locator('[data-rx-panel-open=help]').click();
            await page.locator('[data-rx-training-open]').click();
            const training=page.locator('[data-rx-training]');
            await training.waitFor();
            const action=async(selector)=>{const el=training.locator(selector);await el.click();};
            const next=async()=>{await action('[data-rx-training-next]');};
            assert.equal(await training.getAttribute('data-rx-training'),'launch');
            assert.equal(await page.locator('dialog[open]').count(),0);
            assert.equal(await training.locator('[data-rx-board] button[data-rx-cell]').count(),25);
            // The app is a fixed scroll container; checking documentElement
            // scrollWidth alone misses negative/overflowing implicit grid tracks.
            const assertTrainingGeometry=async()=>{
                await app.evaluate(el=>{el.scrollTop=0;});
                const result=await training.evaluate(el=>{
                    const visible=[...el.querySelectorAll(':scope > *, .genesis-training-board .rx-board-wrap, .genesis-training-pieces .qdrop-piece-slot, .genesis-training-actions button, .genesis-training-tools button')].filter(n=>n.getClientRects().length);
                    const bounds=visible.map(n=>{const r=n.getBoundingClientRect();return {selector:n.className||n.tagName,x:r.x,right:r.right,width:r.width};});
                    const sections=[...el.children].filter(n=>n.getClientRects().length).map(n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom};});
                    const controls=[...el.querySelectorAll('.genesis-training-actions button, .genesis-training-exit, [data-rx-board], .genesis-training-tools button')].map(n=>{const r=n.getBoundingClientRect();return {selector:n.className||n.tagName,top:r.top,bottom:r.bottom,height:r.height};});
                    return {width:innerWidth,height:innerHeight,scroll:el.scrollWidth,client:el.clientWidth,bounds,sections,controls};
                });
                assert.ok(result.scroll<=result.client+1,'training internal horizontal overflow '+JSON.stringify(result));
                for(const b of result.bounds)assert.ok(b.x>=-1&&b.right<=result.width+1&&b.width>0,'training element clipped '+viewport.width+' '+lang+' '+JSON.stringify(b));
                for(const c of result.controls)assert.ok(c.top>=-1&&c.bottom<=result.height+1&&c.height>=44,'training primary control outside viewport '+viewport.width+' '+lang+' '+JSON.stringify(c));
                for(let i=1;i<result.sections.length;i++)assert.ok(result.sections[i].top>=result.sections[i-1].bottom-1,'training not a single ordered column '+JSON.stringify(result.sections));
            };
            await assertTrainingGeometry();
            await page.screenshot({path:'reactor-arena-qa/training-'+viewport.width+'-'+lang+'.png',fullPage:true});
            const startEnergy=await training.locator('[data-rx-training-energy]').innerText();
            await action('[data-rx-lane="1"]');
            assert.equal(Number(await training.locator('[data-rx-training-energy]').innerText()),Number(startEnergy)-1);
            await action('[data-rx-training-retry]');
            assert.equal(await training.locator('[data-rx-training-energy]').innerText(),startEnergy);
            await action('[data-rx-lane="1"]');await next();
            assert.equal(await training.getAttribute('data-rx-training'),'merge');
            assert.equal(await training.locator('[data-rx-lane="0"]').isDisabled(),true);
            await action('[data-rx-lane="2"]');await next();
            assert.equal(await training.getAttribute('data-rx-training'),'reserve');
            await action('[data-rx-reserve]');await action('[data-rx-reserve]');await next();
            assert.equal(await training.getAttribute('data-rx-training'),'rotation');
            const angle=await training.locator('[data-rx-board]').getAttribute('data-angle');
            await action('[data-rx-lane="3"]');
            assert.notEqual(await training.locator('[data-rx-board]').getAttribute('data-angle'),angle);
            await next();
            assert.equal(await training.getAttribute('data-rx-training'),'laser');
            const above=training.locator('[data-rx-cell="17"]'),support=training.locator('[data-rx-cell="22"]');
            assert.equal(await above.getAttribute('data-value'),'1');
            assert.equal(await support.getAttribute('data-value'),'-1');
            await action('[data-rx-training-laser]');await action('[data-rx-cell="22"]');
            assert.equal(await above.getAttribute('data-value'),'');
            assert.equal(await support.getAttribute('data-value'),'1');
            await next();
            assert.equal(await training.getAttribute('data-rx-training'),'joker');
            await action('[data-rx-training-joker]');await action('[data-rx-lane="2"]');await next();
            assert.equal(await training.getAttribute('data-rx-training'),'portal');
            await action('[data-rx-lane="2"]');await assertTrainingGeometry();await action('[data-rx-training-extract]');
            await assertTrainingGeometry();
            await page.screenshot({path:'reactor-arena-qa/training-complete-'+viewport.width+'-'+lang+'.png',fullPage:true});
            await next();await page.locator('[data-rx-station]').waitFor();
            assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before,'training modified player storage');
            await page.locator('[data-rx-panel-open=help]').click();
            await page.locator('[data-rx-training-open]').click();
            await training.waitFor();
            await action('[data-rx-training-skip]');
            await page.locator('[data-rx-station]').waitFor();
            assert.equal(await page.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before,'leaving training modified player storage');
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        }
    }
    await page.setViewportSize({width:390,height:844});
    const otherStation=await context.newPage();await otherStation.goto(url);
    await otherStation.evaluate(k=>localStorage.setItem(k,'{corrupt'),key);
    await page.locator('[data-rx-station-action=recover]').waitFor();
    await page.locator('[data-rx-home-primary]').click();
    assert.equal(await page.locator('[data-rx-research-start]').count(),0);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'{corrupt');
    await page.locator('[data-rx-station-back]').click();
    await otherStation.evaluate(k=>localStorage.removeItem(k),key);
    await page.locator('[data-rx-station-action=first]').waitFor();
    await otherStation.close();
    await chooseExpedition(page);
    await page.locator('[data-rx-research-start]').click();
    await page.locator('[data-rx-board]').waitFor();
    const first=await page.evaluate(k=>localStorage.getItem(k),key);
    assert.equal(JSON.parse(first).progressionMode,'random');
    assert.equal(JSON.parse(first).encounter.contract.campaignId,'reactor-p14-ascent-e-v1');

    await page.locator('[data-rx-context-hint=launch]').waitFor();
    const hintBefore=await page.evaluate(()=>localStorage.getItem('qdrop_genesis_hints_v1'));
    await page.locator('[data-rx-panel-open=context-hint]').click();
    const hintDialog=page.locator('dialog[open][data-rx-panel=context-hint]');await hintDialog.waitFor();
    await page.keyboard.press('2');await page.keyboard.press('r');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),first);
    assert.equal(await page.evaluate(()=>localStorage.getItem('qdrop_genesis_hints_v1')),hintBefore,'opening tip persisted state');
    await page.keyboard.press('Escape');await hintDialog.waitFor({state:'hidden'});
    // Public arena: no scrolling to reach the board, reserve or basic gadgets;
    // modal tools do not issue commands, including keyboard shortcuts.
    await mkdir('reactor-arena-qa',{recursive:true});
    for(const viewport of [{width:320,height:510},{width:375,height:627},{width:320,height:640},{width:360,height:740},{width:390,height:844}]){
        await page.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await app.getAttribute('lang')!==lang)await page.getByRole('button',{name:'Language',exact:true}).click();
            await app.evaluate(e=>{e.scrollTop=0;});
            await page.evaluate(()=>document.fonts.ready);
            const controls=['[data-rx-panel-open=context-hint]','[data-rx-board]','[data-rx-reserve]','[data-rx-laser]','[data-rx-joker]','[data-rx-panel-open=build]','[data-rx-panel-open=settings]'];
            const bounds={};
            for(const selector of controls){
                const box=await page.locator(selector).boundingBox();bounds[selector]=box;
                assert.ok(box&&box.y>=0&&box.y+box.height<=viewport.height+1&&box.x>=0&&box.x+box.width<=viewport.width+1,'arena control outside viewport '+viewport.width+' '+lang+' '+JSON.stringify(bounds));
            }
            assert.ok(bounds['[data-rx-board]'].width>=165,'board too small');
            assert.ok(await app.evaluate(e=>e.scrollHeight<=e.clientHeight+3),'arena scroll overflow '+viewport.width+' '+lang);
            const boardBefore=await page.locator('[data-rx-board]').boundingBox();
            await page.locator('[data-rx-laser]').click();await checkFlightControls(page);
            assert.deepEqual(await page.locator('[data-rx-board]').boundingBox(),boardBefore);
            await page.locator('[data-rx-laser]').click();
            await page.screenshot({path:'reactor-arena-qa/arena-'+viewport.width+'-'+lang+'.png'});
            await page.locator('[data-rx-panel-open=build]').click();
            const sheet=page.locator('dialog[open][data-rx-panel=build]');
            await sheet.waitFor();
            await page.keyboard.press('2');await page.keyboard.press('r');
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),first,'modal shortcut changed run');
            await page.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
            await page.locator('[data-rx-panel-open=settings]').click();
            const settings=page.locator('dialog[open][data-rx-panel=settings]');
            await settings.waitFor();
            await settings.locator('[data-rx-motion-mode]').click();
            assert.equal(await app.getAttribute('data-rx-motion'),'turbo');
            await settings.locator('[data-rx-motion-mode]').click();
            await settings.locator('[data-rx-motion-mode]').click();
            assert.equal(await app.getAttribute('data-rx-motion'),'standard');
            assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),first);
            await page.keyboard.press('Escape');await settings.waitFor({state:'hidden'});
        }
    }
    await page.setViewportSize({width:740,height:360});
    for(const sel of ['[data-rx-board]','[data-rx-panel-open=build]','[data-rx-panel-open=settings]']){
        const r=await page.locator(sel).boundingBox();
        assert.ok(r&&r.y>=0&&r.y+r.height<=360,'landscape arena action below viewport '+sel);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('[data-rx-panel-open=settings]').click();
    let hintsSetting=page.locator('dialog[open][data-rx-panel=settings] [data-rx-hints-toggle]');
    await hintsSetting.click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_genesis_hints_v1')||'null')?.enabled===false);
    await page.keyboard.press('Escape');assert.equal(await page.locator('[data-rx-panel-open=context-hint]').count(),0);
    await page.locator('[data-rx-panel-open=settings]').click();await hintsSetting.click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_genesis_hints_v1')||'null')?.enabled===true);
    await page.keyboard.press('Escape');await page.locator('[data-rx-panel-open=context-hint]').click();
    await page.locator('[data-rx-hint-ack]').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('qdrop_genesis_hints_v1')||'null')?.seen?.includes('launch'));
    assert.equal(await page.locator('[data-rx-panel-open=context-hint]').count(),0);
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),first);
    console.log('Arena: mobile portrait controls, contextual tip opt-out and acknowledgement, no scroll and modal save isolation verified');
    await page.locator('[data-rx-lane]:not(:disabled)').first().click();
    await page.waitForFunction(({key,revision})=>JSON.parse(localStorage.getItem(key)).revision>revision&&JSON.parse(localStorage.getItem(key)).pending===null,{key,revision:JSON.parse(first).revision});
    const saved=await page.evaluate(k=>localStorage.getItem(k),key);
    assert.notEqual(saved,first);
    await page.locator('[data-rx-classic-link]').click();
    await page.locator('.qdrop-menu').waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
    await page.locator('[data-qdrop-v2-link]').click();
    await page.locator('[data-rx-resume]').click();
    await page.locator('[data-rx-board]').waitFor();
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
    assert.equal(await app.getAttribute('data-rx-campaign-length'),'14');
    assert.deepEqual(errors,[]);

    // Measure the fixed outer grid on every frame, including hints, the landing and portal opening.
    const flightContext=await browser.newContext({reducedMotion:'no-preference',serviceWorkers:'block'});
    const flight=await flightContext.newPage();flight.on('pageerror',e=>errors.push(e.message));
    await flight.goto(url);
    for(const viewport of [{width:320,height:568},{width:390,height:844},{width:740,height:360}]){
        await flight.setViewportSize(viewport);
        await flight.evaluate(({key,first})=>{
            const s=JSON.parse(first);
            s.board.blocks=[{id:'left',r:4,c:1,val:2,isFrozen:false},{id:'right',r:4,c:3,val:2,isFrozen:false}];
            s.board.nextPiece=2;s.board.maxBlock=2;s.board.rotationRemaining=4;
            s.encounter.score=s.encounter.contract.target-1;
            localStorage.setItem(key,JSON.stringify(s));
        },{key,first});
        await flight.reload();await flight.locator('[data-rx-resume]').click();
        const grid=flight.locator('[data-rx-board]');await grid.waitFor();await flight.evaluate(()=>document.fonts.ready);
        await grid.evaluate(board=>{
            const read=()=>{const {x,y,width,height}=board.getBoundingClientRect();return [x,y,width,height];};
            window.qaFlightFrames=[read()];
            const tick=()=>{window.qaFlightFrames.push(read());window.qaFlightFrame=requestAnimationFrame(tick);};
            tick();
        });
        await flight.locator('[data-rx-lane="2"]').click();
        await flight.locator('[data-rx-extract]:enabled').waitFor();
        await flight.waitForFunction(()=>document.querySelector('.rx-app').dataset.rxMotionActive==='false');
        await checkFlightControls(flight);
        const frames=await flight.evaluate(()=>{cancelAnimationFrame(window.qaFlightFrame);return window.qaFlightFrames;});
        assert.ok(frames.length>4&&frames.every(r=>r.every((v,i)=>Math.abs(v-frames[0][i])<0.6)),
            'outer board moved during launch or target reached '+JSON.stringify([viewport,frames[0],frames.at(-1)]));
        const raw=await flight.evaluate(k=>localStorage.getItem(k),key);
        assert.equal(await flight.locator('[data-rx-fusion-factor]').getAttribute('data-rx-fusion-factor'),'1.25');
        assert.ok(await flight.locator('.rx-live-factors').isVisible());
        await flight.locator('[data-rx-panel-open=flight-stats]').click();
        const stats=flight.locator('dialog[open][data-rx-panel=flight-stats]');await stats.waitFor();
        assert.match(await stats.innerText(),/Fusioni totali|Total fusions/);
        await flight.keyboard.press('2');await flight.keyboard.press('Escape');
        await flight.locator('[data-rx-panel-open=portal-details]').click();
        assert.ok(await flight.locator('dialog[open] [data-rx-portal-gap]').isVisible());
        await flight.keyboard.press('Escape');
        assert.equal(await flight.evaluate(k=>localStorage.getItem(k),key),raw);
        assert.ok(await flight.locator('.rx-app').evaluate(e=>e.scrollHeight<=e.clientHeight+2));
    }
    await flightContext.close();
    console.log('Flight HUD: stable grid on every frame through extraction eligibility; live factors and read-only statistics verified');

    // Exercise the real committed rotation with motion enabled.
    const motionContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference',serviceWorkers:'block'});
    const animated=await motionContext.newPage();animated.on('pageerror',e=>errors.push(e.message));
    await animated.goto(url);await chooseExpedition(animated);await animated.locator('[data-rx-research-start]').click();
    await animated.locator('[data-rx-board]').waitFor();
    await animated.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.board.fields=[{r:4,c:0,type:'hotzone'}];s.board.blocks=[{id:'turn-frozen',r:4,c:0,val:2,isFrozen:true}];s.board.nextPiece=3;s.board.maxBlock=3;s.board.rotationRemaining=1;s.board.nextRotationDelta=90;localStorage.setItem(k,JSON.stringify(s));},key);
    await animated.reload();await animated.locator('[data-rx-resume]').click();
    await animated.evaluate(()=>{
        window.qaTurn=[];
        let seen=false;
        const sample=()=>{
            const tray=document.querySelector('.rx-motion-tray[data-turn=true]');
            if(tray){
                seen=true;
                const sprite=tray.querySelector('[data-rx-motion-id=turn-frozen]');
                const wells=tray.querySelectorAll('[data-rx-turn-well]');
                if(sprite&&wells.length===25){
                    const index=Math.round(parseFloat(sprite.style.top)/20)*5+Math.round(parseFloat(sprite.style.left)/20);
                    const a=sprite.getBoundingClientRect(),b=wells[index].getBoundingClientRect();
                    const d=Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2);
                    const fixed=document.querySelector('[data-rx-board]>.rx-cell');
                    const matrix=new DOMMatrix(getComputedStyle(tray).transform);
                    window.qaTurn.push({duration:parseFloat(tray.style.getPropertyValue('--rx-ms')),distance:d,fixedHidden:getComputedStyle(fixed).visibility==='hidden',angle:Math.atan2(matrix.b,matrix.a)*180/Math.PI,sockets:wells.length,seated:Boolean(sprite.querySelector('.qdrop-piece-unit[data-seated][data-field=hotzone]'))});
                }
            }
            if(!seen||tray)requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
    });
    const beforeTurn=await animated.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    await animated.locator('[data-rx-lane="2"]').click();
    await animated.waitForFunction(()=>window.qaTurn.some(s=>s.angle>15&&s.angle<75));
    await animated.locator('[data-rx-motion-stage]').waitFor({state:'detached'});
    const samples=await animated.evaluate(()=>window.qaTurn);
    assert.ok(samples.length>=2&&samples.every(s=>s.duration>=500&&s.distance<1.5&&s.fixedHidden&&s.seated&&s.sockets===25),'rotation socket alignment '+JSON.stringify(samples));
    const turned=await animated.evaluate(k=>localStorage.getItem(k),key);
    assert.equal(JSON.parse(turned).board.angle,beforeTurn.board.angle+90);
    await animated.reload();await animated.locator('[data-rx-resume]').click();
    assert.equal(await animated.evaluate(k=>localStorage.getItem(k),key),turned);
    assert.deepEqual(errors,[]);
    await motionContext.close();
    console.log('Rigid rotation: '+samples.length+' browser frame samples, socket centres aligned, exact restore');

    // Actual public outcome via last paid launch. Prepare only valid
    // pre-action fixtures; all terminal changes go through the runtime.
    const outcomeContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    const outcomePage=await outcomeContext.newPage();outcomePage.on('pageerror',e=>errors.push(e.message));
    await outcomePage.goto(url);await chooseExpedition(outcomePage);await outcomePage.locator('[data-rx-research-start]').click();
    await outcomePage.locator('[data-rx-board]').waitFor();
    const baseOutcome=await outcomePage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    for(const clear of [false,true]){
        const fixture=structuredClone(baseOutcome);
        fixture.encounter.energy.spent=fixture.encounter.energy.start-1;
        fixture.encounter.energy.current=1;
        fixture.encounter.revision=fixture.encounter.energy.spent+1;
        fixture.revision=fixture.encounter.revision;
        fixture.board.launchCount=fixture.encounter.energy.spent;
        fixture.board.rotationRemaining=4;
        fixture.board.blocks=clear?[{id:'qa-a',r:4,c:1,val:2,isFrozen:false},{id:'qa-b',r:4,c:3,val:2,isFrozen:false}]:[];
        fixture.board.nextPiece=clear?2:8;fixture.board.maxBlock=clear?2:8;
        fixture.encounter.score=clear?fixture.encounter.contract.target-1:0;
        await outcomePage.evaluate(({key,fixture})=>localStorage.setItem(key,JSON.stringify(fixture)),{key,fixture});
        await outcomePage.reload();await outcomePage.locator('[data-rx-resume]').click();
        await outcomePage.locator('[data-rx-lane="2"]').click();
        if(clear){
            await outcomePage.locator('[data-rx-auto-clear]').waitFor();
            const actual=await outcomePage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
            assert.equal(actual.encounter.energy.current,0);
            assert.ok(actual.encounter.score>=actual.encounter.contract.target);
            assert.equal(actual.encounter.status,'shop');
            assert.equal(await outcomePage.locator('[data-rx-open-atlas]').count(),0);
            await outcomePage.locator('[data-rx-confirm-extraction]').click();
            await outcomePage.locator('[data-rx-open-atlas]').waitFor();
        }else{
            await outcomePage.locator('[data-rx-outcome=lost]').waitFor();
            const lossDetails=outcomePage.locator('.rx-recap-disclosure').first();
            assert.equal(await lossDetails.getAttribute('open'),null);
            const beforeInspect=await outcomePage.evaluate(k=>localStorage.getItem(k),key);
            await lossDetails.locator('summary').click();
            assert.equal(await lossDetails.getAttribute('open'),'');
            assert.equal(await outcomePage.evaluate(k=>localStorage.getItem(k),key),beforeInspect);
            await lossDetails.locator('summary').click();
            const actual=await outcomePage.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
            assert.equal(actual.encounter.energy.current,0);
            assert.ok(actual.encounter.score<actual.encounter.contract.target);
            assert.equal(actual.encounter.status,'gameover');
            assert.equal(actual.encounter.reason,'energy');
            assert.equal(actual.encounter.reward,null);
            assert.equal(await outcomePage.locator('[data-rx-open-atlas],[data-rx-auto-clear]').count(),0);
        }
    }
    await outcomeContext.close();
    assert.deepEqual(errors,[]);
    console.log('Final energy: actual public loss without target; automatic extraction requires a real clear and explicit confirmation');
    // Actual target-reaching fusion with 12 energy left creates a genuine market.
    for(const marketVariant of ["fixed","random"]){
    const marketContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
    const market=await marketContext.newPage();market.on('pageerror',e=>errors.push(e.message));
    await market.goto(url);await chooseExpedition(market);
    // Replay the real expedition that clipped its three routes in short landscape.
    const regressionSeed='QD-LMSN5S';
    if(marketVariant==='fixed')await market.evaluate(seed=>{
        const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const draws=Array.from(seed.slice(3),letter=>(alphabet.indexOf(letter)+0.5)/alphabet.length);
        const original=Math.random;
        Math.random=()=>{
            const value=draws.shift();
            if(!draws.length)Math.random=original;
            return value;
        };
    },regressionSeed);
    await market.locator('[data-rx-research-start]').click();
    await market.locator('[data-rx-board]').waitFor();
    await market.evaluate(k=>{
        const s=JSON.parse(localStorage.getItem(k));
        s.encounter.energy.spent=s.encounter.energy.start-13;s.encounter.energy.current=13;
        s.encounter.revision=s.encounter.energy.spent+1;s.revision=s.encounter.revision;s.board.launchCount=s.encounter.energy.spent;
        s.board.rotationRemaining=4;
        s.board.blocks=[{id:'qa-a',r:4,c:1,val:2,isFrozen:false},{id:'qa-b',r:4,c:3,val:2,isFrozen:false}];
        s.board.nextPiece=2;s.board.maxBlock=2;s.encounter.score=s.encounter.contract.target-1;
        localStorage.setItem(k,JSON.stringify(s));
    },key);
    await market.reload();await market.locator('[data-rx-resume]').click();await market.locator('[data-rx-lane="2"]').click();
    const points=market.locator('[data-rx-action-points]');await points.waitFor();
    const scored=await market.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(Number(await points.getAttribute('data-rx-action-points')),scored.encounter.score-scored.encounter.contract.target+1);
    assert.equal(await market.locator('[data-rx-action-merge]').getAttribute('data-rx-action-merge'),'3');
    await market.locator('[data-rx-extract]').click();
    await market.locator('[data-rx-open-atlas]').waitFor();
    const marketApp=market.locator('.rx-app');
    const marketRaw=await market.evaluate(k=>localStorage.getItem(k),key);
    const marketSave=JSON.parse(marketRaw),cleared=marketSave.encounter;
    if(marketVariant==='fixed')assert.equal(marketSave.seed,regressionSeed);
    console.log('Market layout fixture',marketVariant,JSON.parse(marketRaw).seed,await market.locator('[data-rx-offer]').evaluateAll(els=>els.map(el=>el.getAttribute('data-rx-offer'))));
    assert.equal(cleared.energy.current,12);
    assert.equal(cleared.reward.breakdown.carry,6);
    assert.ok(cleared.score>=cleared.contract.target);
    for(const viewport of [{width:320,height:568},{width:320,height:640},{width:360,height:740},{width:390,height:844},{width:568,height:320},{width:740,height:360}]){
        await market.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await marketApp.getAttribute('lang')!==lang)await market.getByRole('button',{name:'Language',exact:true}).click();
            await marketApp.evaluate(e=>{e.scrollTop=0;});
            await market.evaluate(()=>document.fonts.ready);
            const offers=market.locator('[data-rx-offer]');
            const lines=await offers.evaluateAll(cards=>cards.map(card=>{
                const grade=card.querySelector('[data-rx-offer-tier]'),level=card.querySelector('.qdrop-level-mark');
                const bounds=card.getBoundingClientRect();
                const visible=[grade,level,card.querySelector('.qdrop-price'),card.querySelector('.qdrop-stock-name')].every(el=>{
                    const r=el.getBoundingClientRect(), at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                    return r.width>0&&r.height>0&&r.left>=bounds.left&&r.right<=bounds.right+1&&el.contains(at);
                });
                return {id:card.dataset.rxOffer,tier:card.dataset.tier,offered:Number(card.dataset.rxOfferLevel),grade:grade.textContent,level:level.textContent,visible};
            }));
            for(const line of lines){
                const previous=marketSave.relics.find(relic=>relic.id===line.id)?.level??0;
                assert.equal(line.grade,'Tier '+['','I','II','III'][line.tier]);
                assert.equal(line.level,previous&&previous<line.offered?'L'+previous+' → L'+line.offered:'Lv. '+line.offered);
                assert.ok(line.visible,'offer grade or price clipped before inspection '+line.id+' '+viewport.width+' '+lang);
            }
            for(let i=0;i<await offers.count();i++){
                await offers.nth(i).click();
                await marketApp.evaluate(e=>{e.scrollTop=0;});
                for(const selector of ['[data-rx-buy]','[data-rx-open-atlas]','[data-rx-panel-open=workshop-build]','[data-rx-panel-open=offer-effect]']){
                    const box=await market.locator(selector).boundingBox();
                    assert.ok(box&&box.y>=0&&box.y+box.height<=viewport.height+1,'workshop control outside viewport '+viewport.width+' '+lang+' '+selector+' '+JSON.stringify(box));
                    assert.ok(await market.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();return [0.25,0.5,0.75].every(f=>el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height*f)));}),'workshop control visually covered '+viewport.width+' '+lang+' '+selector);
                }
                assert.ok(await market.locator('[data-rx-buy] .qdrop-price').evaluate(price=>{
                    const r=price.getBoundingClientRect(),button=price.closest('button').getBoundingClientRect();
                    return r.left>=button.left&&r.right<=button.right+1&&r.top>=button.top&&r.bottom<=button.bottom+1;
                }),'price outside purchase button '+viewport.width+' '+lang);
                await market.locator('[data-rx-panel-open=offer-effect]').click();
                const info=market.locator('dialog[open][data-rx-panel=offer-effect]');await info.waitFor();
                assert.ok((await info.locator('.rx-offer-full-copy').innerText()).length>20);
                assert.equal(await market.evaluate(k=>localStorage.getItem(k),key),marketRaw);
                await market.keyboard.press('Escape');await info.waitFor({state:'hidden'});
            }
            await market.screenshot({path:'reactor-arena-qa/workshop-'+marketVariant+'-'+viewport.width+'-'+lang+'.png'});
            await market.locator('[data-rx-panel-open=workshop-build]').click();
            const inventory=market.locator('dialog[open][data-rx-panel=workshop-build]');
            await inventory.waitFor();
            assert.equal(await market.evaluate(k=>localStorage.getItem(k),key),marketRaw);
            await market.keyboard.press('Escape');await inventory.waitFor({state:'hidden'});
            await market.locator('[data-rx-open-atlas]').click();
            await market.locator('[data-rx-enter]').waitFor();
            await marketApp.evaluate(e=>{e.scrollTop=0;});
            if(marketVariant==='fixed'&&viewport.width===320&&viewport.height===568&&lang==='it'){
                const signal=market.locator('[data-rx-flight-story=fracture-contact]');
                await signal.click();const transmission=market.locator('dialog[open] [data-rx-story=fracture-contact]');
                await transmission.waitFor();
                await market.keyboard.press('Escape');await signal.click();
                const advance=transmission.locator('[data-rx-story-next]');
                while((await advance.innerText()).includes('Continua'))await advance.click();
                assert.match(await advance.innerText(),/Concludi/);
                await advance.click();await transmission.waitFor({state:'hidden'});
                assert.ok(await market.evaluate(()=>JSON.parse(localStorage.getItem('qdrop_genesis_story_v1')).seen.includes('fracture-contact')));
                assert.equal(await market.evaluate(k=>localStorage.getItem(k),key),marketRaw);
            }
            const routeButtons=market.locator('[data-rx-route]');
            const count=await routeButtons.count();assert.ok(count>0);
            for(let i=0;i<count;i++){
                const route=routeButtons.nth(i);
                const visible=await route.evaluate(el=>{
                    const r=el.getBoundingClientRect();
                    return r.width>=44&&r.height>=44&&r.left>=0&&r.right<=innerWidth+1&&
                        [r.top+2,r.top+r.height/2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
                });
                assert.ok(visible,'route clipped or covered '+marketSave.seed+' '+viewport.width+'×'+viewport.height+' '+lang+' '+await route.getAttribute('data-rx-route')+' '+JSON.stringify(await route.boundingBox()));
                await route.click();
                assert.equal(await route.getAttribute('aria-pressed'),'true');
                const go=await market.locator('[data-rx-enter]').boundingBox();
                assert.ok(go&&go.y>=0&&go.y+go.height<=viewport.height+1,'atlas enter outside viewport '+viewport.width+' '+lang+' '+JSON.stringify(go));
                assert.ok(await market.locator('[data-rx-enter]').evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));}),'atlas enter covered');
            }
            await market.screenshot({path:'reactor-arena-qa/atlas-'+marketVariant+'-'+viewport.width+'-'+lang+'.png'});
            await market.locator('[data-rx-back-shop]').click();
            assert.equal(await market.evaluate(k=>localStorage.getItem(k),key),marketRaw,'navigation inspection mutated saved run');
        }
    }
    await market.setViewportSize({width:390,height:844});
    const available=market.locator('[data-rx-offer][data-available=true]').first();
    if(await available.count()){
        await available.click();
        const buy=market.locator('[data-rx-buy]'),id=await buy.getAttribute('data-rx-buy');
        await buy.click();
        await market.locator('[data-rx-panel-open=workshop-build]').click();
        const inventory=market.locator('dialog[open][data-rx-panel=workshop-build]');
        await inventory.waitFor();
        const acquired=await market.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key)).relics.some(r=>r.id===id),{key,id});
        assert.ok(acquired,'purchase not persisted');
        await market.keyboard.press('Escape');
    }
    await market.locator('[data-rx-open-atlas]').click();
    const transit=market.locator('[data-rx-route][data-route-type=transit]');
    await transit.click();
    const previewEnergy=Number(await transit.getAttribute('data-rx-route-energy'));
    const previewTarget=Number(await transit.getAttribute('data-rx-route-target'));
    assert.equal(previewEnergy,26);assert.equal(previewTarget,2000);
    await market.locator('[data-rx-enter]').click();
    await market.locator('[data-rx-board]').waitFor();
    assert.equal(await marketApp.getAttribute('data-rx-phase'),'2');
    const next=await market.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.deepEqual(next.history[0],cleared);
    assert.equal(next.encounter.contract.energy.carryIn,6);
    assert.equal(next.encounter.energy.start,previewEnergy);
    assert.equal(next.encounter.contract.target,previewTarget);
    assert.equal(next.encounter.energy.current,previewEnergy);
    const rawNext=await market.evaluate(k=>localStorage.getItem(k),key);
    await market.reload();await market.locator('[data-rx-resume]').click();await market.locator('[data-rx-board]').waitFor();
    assert.equal(await market.evaluate(k=>localStorage.getItem(k),key),rawNext,'phase handoff changes on restore');
    console.log('P1 to P2: 12 remaining → 6 carry → 26 actual starting energy, previous score preserved in history, exact restore');
    assert.deepEqual(errors,[]);
    await marketContext.close();
    console.log('Workshop and Atlas: twelve phone/language variants, offer grades, inventory, route selection and actual next encounter',marketVariant);
    }

    // Public observatory uses one catalog tab and a native details sheet.
    const obsContext=await browser.newContext({viewport:{width:320,height:640},reducedMotion:'reduce',serviceWorkers:'block'});
    const obs=await obsContext.newPage();obs.on('pageerror',e=>errors.push(e.message));
    await obs.goto(url);await obs.locator('[data-rx-research-open]').click();
    const obsApp=obs.locator('.rx-app');
    for(const viewport of [{width:320,height:640},{width:360,height:740},{width:390,height:844}]){
        await obs.setViewportSize(viewport);
        for(const lang of ['it','en']){
            if(await obsApp.getAttribute('lang')!==lang)await obs.getByRole('button',{name:'Language',exact:true}).click();
            await obsApp.evaluate(e=>{e.scrollTop=0;});
            await obs.locator('[data-rx-observatory-tab=research]').click();
            const groups=obs.locator('[data-rx-research-group]');
            assert.equal(await groups.count(),5);
            for(const group of await groups.all()){
                const geometry=await group.evaluate(el=>({id:el.dataset.rxResearchGroup,text:el.innerText,width:el.clientWidth,scrollWidth:el.scrollWidth}));
                assert.ok(geometry.scrollWidth<=geometry.width+1,'constellation label overflow '+viewport.width+' '+lang+' '+JSON.stringify(geometry));
            }
            for(let i=0;i<5;i++){
                await groups.nth(i).click();
                const project=obs.locator('[data-rx-project]:visible').first(),id=await project.getAttribute('data-rx-project');
                await project.click();
                const sheet=obs.locator('dialog[open].rx-research-modal');await sheet.waitFor();
                assert.equal(await sheet.locator('[data-rx-research-detail]').getAttribute('data-rx-research-detail'),id);
                assert.ok(await sheet.locator('[data-rx-research-buy]').isDisabled(),'fresh profile should not afford research');
                await obs.keyboard.press('Escape');await sheet.waitFor({state:'hidden'});
                assert.equal(await project.evaluate(e=>document.activeElement===e),true);
            }
            await obs.screenshot({path:'reactor-arena-qa/observatory-'+viewport.width+'-'+lang+'.png'});
            await obs.locator('[data-rx-observatory-tab=protocols]').click();
            assert.equal(await obs.locator('[data-rx-project]:visible').count(),0);
            assert.ok(await obs.locator('[data-rx-protocol-buy]:visible').count()>0);
            await obs.locator('[data-rx-observatory-tab=research]').click();
            assert.equal(await obs.locator('[data-rx-protocol-buy]:visible').count(),0);
            assert.ok(await obsApp.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'observatory horizontal overflow');
        }
    }
    await obs.locator('[data-rx-research-close]').click();
    await obs.locator('[data-rx-station]').waitFor();
    assert.equal(await obs.evaluate(k=>localStorage.getItem(k),key),null);
    await obsContext.close();
    assert.deepEqual(errors,[]);
    console.log('Observatory: five constellations, modal focus return, two tabs, six phone/language variants, no accidental purchase or run');

    // The full engine fixture is produced by the existing journal traversal.
    // Resume it through the public route, clear the last barrier and test the
    // real seal draft. This is a prepared fixture, not a natural playthrough.
    if(process.env.QDROP_REACTOR_FINALE_FIXTURE==='1'){
        const fixtures=JSON.parse(await readFile('reactor-finale-fixtures.json','utf8'));
        const fixture=fixtures.at(-1),ctx=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'}),boss=await ctx.newPage();
        boss.on('pageerror',e=>errors.push(e.message));
        await boss.goto(url);
        await boss.evaluate(({key,snapshot})=>localStorage.setItem(key,JSON.stringify(snapshot)),{key,snapshot:fixture.snapshot});
        await boss.reload();await boss.locator('[data-rx-resume]').click();
        for(const viewport of [{width:320,height:510},{width:390,height:742},{width:568,height:320},{width:740,height:360}]){
            await boss.setViewportSize(viewport);await checkFlightControls(boss);
            await boss.locator('[data-rx-panel-open=barrier-details]').click();
            await boss.locator('dialog[open] [data-rx-finale-aspect]').waitFor();await boss.keyboard.press('Escape');
        }
        // Browser chrome and display cutouts can leave a short usable playing
        // area even when the portrait viewport is above the compact breakpoint.
        await boss.setViewportSize({width:375,height:627});
        const cutouts=await boss.addStyleTag({content:'.rx-app[data-rx-screen=playing] {padding-block:24px 28px !important}'});
        await checkFlightControls(boss);
        assert.ok((await boss.locator('[data-rx-board]').boundingBox()).width>=200,'cutouts squeezed the boss board');
        await cutouts.evaluate(node=>node.remove());
        await boss.setViewportSize({width:390,height:844});
        await boss.locator('[data-rx-lane="'+fixture.lane+'"]').click();
        await boss.locator('[data-rx-extract]').click();
        const ceremony=boss.locator('[data-rx-seal-ceremony]');await ceremony.waitFor();
        const before=await boss.evaluate(k=>localStorage.getItem(k),key);
        const choices=ceremony.locator('[data-rx-seal-choice]');assert.ok(await choices.count()>1);
        for(const viewport of [{width:320,height:640},{width:360,height:740},{width:390,height:844}]){
            await boss.setViewportSize(viewport);
            for(const lang of ['it','en']){
                if(await boss.locator('.rx-app').getAttribute('lang')!==lang)await boss.getByRole('button',{name:'Language',exact:true}).click();
                await boss.locator('.rx-app').evaluate(e=>{e.scrollTop=0;});
                for(let i=0;i<await choices.count();i++){
                    await choices.nth(i).click();const id=await choices.nth(i).getAttribute('data-rx-seal-choice');
                    assert.equal(await ceremony.locator('[data-rx-rare]').getAttribute('data-rx-rare'),id);
                    await ceremony.locator('[data-rx-panel-open=seal-effect]').click();
                    const sealInfo=boss.locator('dialog[open][data-rx-panel=seal-effect]');await sealInfo.waitFor();
                    assert.ok((await sealInfo.locator('.rx-seal-full-copy p').innerText()).length>20);
                    assert.equal(await boss.evaluate(k=>localStorage.getItem(k),key),before);
                    await boss.keyboard.press('Escape');await sealInfo.waitFor({state:'hidden'});
                    assert.equal(await boss.evaluate(k=>localStorage.getItem(k),key),before);
                    const rect=await ceremony.locator('[data-rx-rare]').boundingBox();
                    assert.ok(rect&&rect.y>=0&&rect.y+rect.height<=viewport.height+1,'seal confirmation outside viewport '+viewport.width+' '+lang+' '+JSON.stringify(rect));
                }
                await boss.screenshot({path:'reactor-arena-qa/seal-'+viewport.width+'-'+lang+'.png'});
            }
        }
        const id=await ceremony.locator('[data-rx-rare]').getAttribute('data-rx-rare');
        await ceremony.locator('[data-rx-rare]').click();
        await boss.locator('[data-rx-victory=true]').waitFor();
        const after=await boss.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
        assert.equal(after.market.filter(a=>a.kind==='claim-rare'&&a.phase===14&&a.id===id).length,1);
        await ctx.close();assert.deepEqual(errors,[]);
        console.log('Seal ceremony: actual final boss reward, reversible selection, six mobile layouts and single committed claim');
    }
    // Internal comparison route remains available to automated development.
    await page.goto(url+'?reactor=preview');
    await page.locator('.rx-app').waitFor();
    assert.equal(await page.locator('.rx-app').getAttribute('data-rx-early-access'),null);
    console.log('Early Access default Ascent E, real launch, V1 Classic and byte-exact V2 resume verified');
}finally{await browser?.close();server.kill();}
