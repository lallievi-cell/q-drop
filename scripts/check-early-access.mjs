import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {chromium} from 'playwright';
const trimmed=(process.env.VITE_BASE_PATH||'/q-drop/').split('/').filter(Boolean).join('/');
const base=trimmed?'/'+trimmed+'/':'/';
const url='http://127.0.0.1:4197'+base;
const key='qdrop_reactor_v5_draft_m1';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4197'],{stdio:'inherit'});
let browser;
try{
    for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{/* startup */}await new Promise(r=>setTimeout(r,250));}
    browser=await chromium.launch();
    const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url);
    const app=page.locator('[data-rx-early-access=true]');
    await app.waitFor();
    assert.equal(await app.getAttribute('data-rx-campaign-mode'),'seeded-p14-ascent-e-v1');
    assert.equal(await app.getAttribute('data-rx-campaign-length'),'14');
    await page.locator('[data-rx-research-start]').click();
    await page.locator('[data-rx-board]').waitFor();
    const first=await page.evaluate(k=>localStorage.getItem(k),key);
    assert.equal(JSON.parse(first).progressionMode,'random');
    assert.equal(JSON.parse(first).encounter.contract.campaignId,'reactor-p14-ascent-e-v1');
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
    // Internal comparison route remains available to automated development.
    await page.goto(url+'?reactor=preview');
    await page.locator('.rx-app').waitFor();
    assert.equal(await page.locator('.rx-app').getAttribute('data-rx-early-access'),null);
    console.log('Early Access default Ascent E, real launch, V1 Classic and byte-exact V2 resume verified');
}finally{await browser?.close();server.kill();}
