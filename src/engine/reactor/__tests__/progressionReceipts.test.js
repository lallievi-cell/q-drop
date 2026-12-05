import {describe,it,expect} from 'vitest';
import {buildResearchSnapshot} from '../marketResearch.js';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,DRAFT_KEY} from '../saveDraft.js';
import {terminalReceipt,claimTerminalReceipt,readReactorProgress,RECEIPT_PREFIX,receiptClaimState,validTerminalReceipt} from '../progressionReceipts.js';
import {resolvePhaseTwoEntry} from '../phaseEntry.js';
import {readMarket,readRareDraft} from '../market.js';
import {projectReactorRun} from '../runProjection.js';
import {P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,REFERENCE_CAMPAIGN_ID,campaignForId} from '../campaignLayout.js';
import {emptyReactorMastery} from '../masteryProgress.js';
const configurationId='core_standard:equilibrium';
function storage(){const m=new Map([['qdrop_meta_save','original-profile'],['qdrop_active_run','original-active']]);return {get length(){return m.size;},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function fresh(runId,progressionMode='random'){
    const seed='receipt-test-'+runId,research=buildResearchSnapshot({seed,configurationId});
    return createInitialReactorDraft({runId,seed,configurationId,research,progressionMode});
}
// Prepared pre-loss checkpoint followed by a real paid launch and durable
// terminal transaction. No fabricated terminal score/reward object.
function lose(db,runId,mode='random'){
    const s=fresh(runId,mode),e=s.encounter;
    e.energy.spent=e.energy.start-1;e.energy.current=1;e.revision=e.energy.spent+1;s.revision=e.revision;s.board.launchCount=e.energy.spent;
    s.board.blocks=[];s.board.nextPiece=8;s.board.maxBlock=8;s.board.rotationRemaining=4;
    const init=initializeDraft(db,s);expect(init.ok,init.error).toBe(true);
    const staged=stageDraft(db,{expectedRaw:init.raw,expectedRevision:s.revision,command:{kind:'launch',lane:2,rotation:null}});expect(staged.ok).toBe(true);
    const result=commitDraft(db,{expectedRaw:staged.raw,resolve:resolveReactorBoard});expect(result.ok,result.error).toBe(true);expect(result.snapshot.encounter.status).toBe('gameover');return result;
}
const claim=(db,r)=>claimTerminalReceipt(db,{runId:r.snapshot.runId,revision:r.snapshot.revision});
describe('Separate permanent V2 terminal receipts',()=>{
    it('does not award practice, active or pending runs and never touches original profile',()=>{
        const db=storage(),s=fresh('playing');expect(terminalReceipt(s)).toBeNull();
        const r=lose(db,'practice','practice');expect(terminalReceipt(r.snapshot)).toBeNull();expect(claim(db,r).error).toBe('receipt-ineligible');
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:0,receipts:[]});expect(db.getItem('qdrop_meta_save')).toBe('original-profile');
    });
    it('awards one candidate consolation and never duplicates on retry/reload, aggregates distinct runs',()=>{
        const db=storage(),r=lose(db,'loss-a'),receipt=terminalReceipt(r.snapshot);
        expect(receipt).toMatchObject({outcome:'lost',fragments:1,cleared:0});expect(receipt.paidLaunches).toBeGreaterThanOrEqual(8);
        expect(claim(db,r)).toMatchObject({ok:true,replayed:false});expect(claim(db,r)).toMatchObject({ok:true,replayed:true});
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:1,records:{[configurationId]:{runs:1,bestPhase:0,sectorClears:0,bestScore:0}}});
        const key=[...Array(db.length).keys()].map(i=>db.key(i)).find(k=>k.startsWith('qdrop_reactor_v5_draft'));
        db.removeItem(key);const r2=lose(db,'loss-b');expect(claim(db,r2).ok).toBe(true);
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:2,records:{[configurationId]:{runs:2}}});
        expect(db.getItem('qdrop_active_run')).toBe('original-active');expect(db.getItem('qdrop_meta_save')).toBe('original-profile');
    });
    it('recovers quota failure, rejects stale revision and conflicting same-ID receipt',()=>{
        const db=storage(),r=lose(db,'fault');const original=db.setItem;
        db.setItem=(k,v)=>{if(k.startsWith(RECEIPT_PREFIX))throw Error('quota');original(k,v);};
        expect(claim(db,r).error).toBe('receipt-write');expect(readDraft(db).raw).toBe(r.raw);expect(readReactorProgress(db).fragments).toBe(0);
        db.setItem=original;expect(claimTerminalReceipt(db,{runId:'fault',revision:r.snapshot.revision-1}).error).toBe('stale-draft');
        expect(claim(db,r).ok).toBe(true);const key=RECEIPT_PREFIX+'fault',record=JSON.parse(db.getItem(key));
        db.setItem(key,JSON.stringify({...record,score:1}));expect(claim(db,r).error).toBe('receipt-conflict');
        db.setItem(key,'{');expect(readReactorProgress(db).ok).toBe(false);expect(readDraft(db).raw).toBe(r.raw);
    });
});

function act(db,r,command){
    const p=stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});
    expect(p.ok,p.error).toBe(true);
    const done=commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard,resolveEntry:resolvePhaseTwoEntry});
    expect(done.ok,done.error).toBe(true);return done;
}
function prepareHigh(db,s){
    const t=structuredClone(s);
    t.board.blocks=[{id:'a',r:4,c:0,val:10,isFrozen:false},{id:'b',r:4,c:1,val:10,isFrozen:false}];
    t.board.angle=0;t.board.nextPiece=10;t.board.maxBlock=10;
    db.removeItem(DRAFT_KEY);
    const r=initializeDraft(db,t);expect(r.ok,r.error).toBe(true);return r;
}
const launch={kind:'launch',lane:2,rotation:null};
describe('Terminal archive end-to-end gates',()=>{
    it('uses committed P1-P3 extraction and rare claim, records sold acquisitions, excludes overrun launches',()=>{
        const db=storage(),s=fresh('clear-run');s.encounter.wallet=500;
        const open1=act(db,prepareHigh(db,s),launch);
        expect(terminalReceipt(open1.snapshot)).toBeNull();
        const extra=act(db,open1,{...launch,lane:4});
        expect(extra.snapshot.encounter.portal.launchesUsed).toBe(1);
        let shop=act(db,extra,{kind:'extract'});
        const id=readMarket(shop.snapshot).offers.find(o=>o.available).id;
        shop=act(db,shop,{kind:'buy',id});shop=act(db,shop,{kind:'sell',id});
        const p2=act(db,shop,{kind:'enter',type:'transit',maintenance:[]});
        const shop2=act(db,act(db,prepareHigh(db,p2.snapshot),launch),{kind:'extract'});
        const p3=act(db,shop2,{kind:'enter',type:'boss',anomalyId:'photonic',maintenance:[]});
        const extracted=act(db,act(db,prepareHigh(db,p3.snapshot),launch),{kind:'extract'});
        expect(terminalReceipt(extracted.snapshot)).toBeNull();expect(claim(db,extracted).error).toBe('receipt-ineligible');
        const rare=readRareDraft(extracted.snapshot).offers[0],finished=act(db,extracted,{kind:'claim-rare',id:rare});
        const receipt=terminalReceipt(finished.snapshot);
        expect(receipt).toMatchObject({outcome:'sector-clear',cleared:3,paidLaunches:3,fragments:projectReactorRun(finished.snapshot).fragments});
        expect(receipt.mastery.fusions).toBeGreaterThanOrEqual(3);expect(receipt.mastery.validPurchases).toBe(1);expect(extra.snapshot.mastery).toEqual(open1.snapshot.mastery);
        expect(receipt.fragments).toBeGreaterThanOrEqual(10);expect(receipt.discoveries).toEqual([id,rare].sort());
        expect(claim(db,finished)).toMatchObject({ok:true,replayed:false});
        expect(receiptClaimState(readReactorProgress(db),receipt)).toBe('claimed');
        expect(claim(db,finished)).toMatchObject({ok:true,replayed:true});
        expect(readReactorProgress(db).records[configurationId]).toEqual({runs:1,sectorClears:1,bestPhase:3,bestScore:receipt.score});
    });
    it('detects same-ID divergent receipts and impossible terminal reward totals',()=>{
        const db=storage(),done=lose(db,'conflict'),r=terminalReceipt(done.snapshot);
        expect(receiptClaimState(readReactorProgress(db),r)).toBe('pending');
        expect(claim(db,done).ok).toBe(true);
        const key=RECEIPT_PREFIX+r.runId;db.setItem(key,JSON.stringify({...r,score:r.score+1}));
        expect(receiptClaimState(readReactorProgress(db),r)).toBe('conflict');
        expect(claim(db,done).error).toBe('receipt-conflict');
        expect(validTerminalReceipt({...r,fragments:10})).toBe(false);
        expect(validTerminalReceipt({...r,outcome:'sector-clear',cleared:3,fragments:0})).toBe(false);
    });
    it('fails closed on a concurrent key insertion, recovers with a fresh scan',()=>{
        const db=storage(),done=lose(db,'race');expect(claim(db,done).ok).toBe(true);
        const r=terminalReceipt(done.snapshot),original=db.getItem;let changed=false;
        db.getItem=key=>{const value=original(key);if(!changed&&key===RECEIPT_PREFIX+'race'){changed=true;db.setItem(RECEIPT_PREFIX+'second',JSON.stringify({...r,runId:'second'}));}return value;};
        expect(readReactorProgress(db)).toEqual({ok:false,error:'archive-changed'});
        expect(readReactorProgress(db)).toMatchObject({ok:true,fragments:2});
    });
});

describe('Versioned expanded terminal archive (receipt fixtures, not a board run)',()=>{
    function expanded(campaignId,runId,cleared,outcome='lost'){
        const layout=campaignForId(campaignId),first=layout.bossPhases[0],mastery={...emptyReactorMastery(),fusions:110};
        return {version:2,campaignId,runId,seed:runId,revision:200,configurationId,outcome,cleared,score:400000,paidLaunches:120,
            fragments:cleared>=first?10+5*(cleared-first):0,discoveries:[],mastery,proof:{gravityMask:7,purchases:[]},
            ...(cleared>=layout.masteryCheckpoint?{masteryCheckpoint:{phase:layout.masteryCheckpoint,totals:{...mastery,fusions:30},gravityMask:7,purchases:[]}}:{})};
    }
    it.each([P14_CAMPAIGN_ID,P16_CAMPAIGN_ID])('rejects unknown/mixed schedule, incomplete victory and absent frozen evidence in %s',campaignId=>{
        const layout=campaignForId(campaignId),r=expanded(campaignId,'winner',layout.length,'victory');
        expect(validTerminalReceipt(r)).toBe(true);
        expect(validTerminalReceipt({...r,cleared:layout.length-1})).toBe(false);
        expect(validTerminalReceipt({...r,outcome:'lost'})).toBe(false);
        expect(validTerminalReceipt({...r,outcome:'checkpoint-clear'})).toBe(false);
        expect(validTerminalReceipt({...r,campaignId:'unknown'})).toBe(false);
        expect(validTerminalReceipt({...r,version:1})).toBe(false);
        expect(validTerminalReceipt({...r,fragments:r.fragments-1})).toBe(false);
        expect(validTerminalReceipt({...r,paidLaunches:60*layout.length+1})).toBe(false);
        const {masteryCheckpoint,...without}=r;
        expect(masteryCheckpoint.phase).toBe(layout.masteryCheckpoint);expect(validTerminalReceipt(without)).toBe(false);
        expect(validTerminalReceipt({...r,masteryCheckpoint:{...masteryCheckpoint,phase:layout.masteryCheckpoint+1}})).toBe(false);
        expect(validTerminalReceipt({...r,campaignId:undefined})).toBe(false);
    });
    it('preserves old receipts and aggregates real sector clears across schedules without duplicate mastery currency',()=>{
        const db=storage(),legacy={version:1,runId:'legacy',seed:'legacy',revision:40,configurationId,outcome:'sector-clear',cleared:3,score:3000,paidLaunches:30,fragments:10,discoveries:[]};
        const a=expanded(P14_CAMPAIGN_ID,'p14',14,'victory'),b=expanded(P16_CAMPAIGN_ID,'p16',7),c=expanded(P16_CAMPAIGN_ID,'p16-early',3);
        for(const r of [legacy,a,b,c]){expect(validTerminalReceipt(r)).toBe(true);db.setItem(RECEIPT_PREFIX+r.runId,JSON.stringify(r));}
        const progress=readReactorProgress(db);
        expect(progress).toMatchObject({ok:true,fragments:10+65+25,earnedFragments:130,records:{[configurationId]:{runs:4,victories:1,sectorClears:6,bestPhase:14}},
            campaignRecords:{[REFERENCE_CAMPAIGN_ID]:{[configurationId]:{runs:1,sectorClears:1}},[P14_CAMPAIGN_ID]:{[configurationId]:{runs:1,victories:1,sectorClears:4}},[P16_CAMPAIGN_ID]:{[configurationId]:{runs:2,sectorClears:1,bestPhase:7}}}});
        expect(progress.mastery.rewardFragments).toBe(30);
        expect(receiptClaimState(progress,a)).toBe('claimed');
        expect(receiptClaimState(progress,{...a,campaignId:P16_CAMPAIGN_ID})).toBe('conflict');
        expect(db.getItem('qdrop_meta_save')).toBe('original-profile');
        expect(db.getItem(RECEIPT_PREFIX+'legacy')).toBe(JSON.stringify(legacy));
    });
});
