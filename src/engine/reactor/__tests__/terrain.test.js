import {describe,it,expect} from 'vitest';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,readDraft,validDraft,DRAFT_KEY} from '../saveDraft.js';
import {validTerrain,planThermalFields,planTerrain,terrainSeed,terrainSchedule,campaignTerrainSchedule} from '../terrain.js';
import {createSeededRng} from '../../prng';
import {applyGravityStep} from '../../gravity';
import {planShieldPurge} from '../shieldPurge.js';
import {mapVisualToBoardCoords} from '../../grid';
import {motionPlan} from '../motion.js';
import {campaignForId,campaignDifficultyPhase,P14_CAMPAIGN_ID,P16_CAMPAIGN_ID,P14_SECTOR_CAMPAIGN_ID,P14_GROWTH_CAMPAIGN_ID} from '../campaignLayout.js';
import {entryWallValue} from '../phaseEntry.js';
import {FULL_ATLAS,P14_ATLAS,P16_ATLAS} from '../atlas.js';
import {reactorWallCount} from '../coreLoadout.js';
const fresh=()=>createInitialReactorDraft({runId:'terrain-test',seed:'terrain-test'});
const block=(id,r,c,val)=>({id,r,c,val,isFrozen:false});
function db(){const m=new Map();let fail=false;return {getItem:k=>m.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');m.set(k,v);},fail:v=>{fail=v;}};}
const command={kind:'launch',lane:2,rotation:null};
function pending(s,storage){const r=initializeDraft(storage,s);expect(r.ok).toBe(true);const p=stageDraft(storage,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command});expect(p.ok).toBe(true);return p;}
const commit=(d,p)=>commitDraft(d,{expectedRaw:p.raw,resolve:resolveReactorBoard});
describe('Restricted original board terrain',()=>{
    it.each([[4,false,true],[-2,false,true],[4,true,false],[-2,true,true]])(
        'resolves a repulsor sending value %i into a black hole with paradox %s', (value,paradox,absorbed)=>{
            const s=createInitialReactorDraft({runId:'side-contact',seed:'side-contact',
                relics:paradox?[{id:'controlled_paradox',level:1}]:[]});
            s.board.blocks=[block('drifting',1,1,value)];
            s.board.fields=[{type:'repulsor',r:2,c:1},{type:'blackhole',r:2,c:0}];
            const storage=db(),p=pending(s,storage);
            const outcome=resolveReactorBoard(p.snapshot,p.snapshot.pending.command);
            expect(outcome.events.some(e=>e.type==='repulse'&&e.r===2&&e.c===1)).toBe(true);
            expect(outcome.board.blocks.some(x=>x.id==='drifting')).toBe(!absorbed);
            expect(outcome.events.filter(e=>e.type==='absorb'&&e.r===2&&e.c===0)).toHaveLength(Number(absorbed));
            expect(outcome.events.filter(e=>e.type==='wall-destroyed'&&e.id==='drifting')).toHaveLength(Number(value<0));
            const committed=commit(storage,p);
            expect(committed.ok).toBe(true);expect(readDraft(storage).snapshot.board).toEqual(outcome.board);
        });
    it('validates exact board-space fields, rejects duplicates, unsupported types and coordinates',()=>{
        expect(validTerrain([{type:'hotzone',r:4,c:0},{type:'stasis',r:4,c:1}])).toBe(true);
        for(const fields of [[{type:'hotzone',r:5,c:0}],[{type:'portal_a',r:0,c:0}],[{type:'hotzone',r:0,c:0,permanent:true}],[{type:'hotzone',r:0,c:0},{type:'stasis',r:0,c:0}]]){
            expect(validTerrain(fields)).toBe(false);const s=fresh();s.board.fields=fields;expect(validDraft(s)).toBe(false);
        }
    });
    it('uses the original additive thermal factor, original center preference and +10 gold per heated cell',()=>{
        for(const n of [0,1,2]){
            const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,1)];
            s.board.fields=Array.from({length:n},(_,c)=>({type:'hotzone',r:4,c}));
            const d=db(),p=pending(s,d),result=resolveReactorBoard(p.snapshot,command);
            expect(result.evidence.score).toBe(75*(1+4*n));expect(result.evidence.eventGold).toBe(10*n);
            if(n)expect(result.board.blocks[0]).toMatchObject({id:'a',r:4,c:0,val:2});
            const done=commit(d,p);expect(done.ok).toBe(true);expect(done.snapshot.board.fields).toEqual(s.board.fields);
            expect(done.snapshot.encounter.wallet).toBe(10*n);expect(done.snapshot.encounter.energy.spent).toBe(1);
        }
    });
    it('excludes a stasis occupant from fusion, including a Joker neighbor; no fake score or refund',()=>{
        const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,0)];
        s.board.fields=[{type:'stasis',r:4,c:1}];
        const d=db(),p=pending(s,d),done=commit(d,p);
        expect(done.ok).toBe(true);expect(done.snapshot.encounter.score).toBe(0);
        expect(done.snapshot.board.blocks).toHaveLength(3);expect(done.snapshot.encounter.energy.spent).toBe(1);
    });
    it('replays a heated fusion after storage failure byte-for-byte, never pays twice',()=>{
        const s=fresh();s.board.blocks=[block('a',4,0,1),block('b',4,1,1)];s.board.fields=[{type:'hotzone',r:4,c:0}];
        const a=db(),b=db(),pa=pending(s,a),pb=pending(s,b),expected=commit(a,pa);
        expect(expected.ok).toBe(true);b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(b.getItem(DRAFT_KEY)).toBe(pb.raw);expect(commit(b,readDraft(b)).raw).toBe(expected.raw);
        expect(commit(b,pb).error).toBe('stale-draft');
    });
    it('plans only free distinct cells with seeded repeatability and original P2/P3 bounds',()=>{
        const blocks=[block('a',2,2,1)];
        for(const phase of [2,3])for(let i=0;i<100;i++){
            const a=planThermalFields(blocks,phase,createSeededRng('field-'+i)),b=planThermalFields(blocks,phase,createSeededRng('field-'+i));
            expect(a).toEqual(b);expect(validTerrain(a)).toBe(true);expect(a.length).toBeLessThanOrEqual(phase-1);
            expect(a.every(f=>Math.abs(f.r-2)+Math.abs(f.c-2)===1)).toBe(true);
        }
        expect(planThermalFields([],1,()=>{throw Error('unexpected draw');})).toEqual([]);
    });
});

describe('Persistent physical contacts using the original gravity primitives',()=>{
    const launch=(d,r,lane)=>{const cmd={kind:'launch',lane,rotation:null};const p=stageDraft(d,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:cmd});expect(p.ok).toBe(true);return commit(d,p);};
    it('mutates the actual landed cube once and keeps the guard after reload',()=>{
        const s=fresh();s.board.nextPiece=6;s.board.fields=[{type:'nebula',r:4,c:2}];
        const d=db(),p=pending(s,d),done=commit(d,p);expect(done.ok).toBe(true);
        const mutated=done.snapshot.board.blocks[0];expect([1,2]).toContain(mutated.val);expect(mutated.isMutated).toBe(true);
        expect(done.feedback.terrainContacts).toEqual(['mutation']);
        expect(done.feedback.motion.flatMap(f=>f.effects??[])).toContainEqual({type:'mutation',r:4,c:2,values:{before:6,after:mutated.val}});
        const next=launch(d,readDraft(d),0);expect(next.ok).toBe(true);
        expect(next.snapshot.board.blocks.find(x=>x.id===mutated.id)).toEqual(mutated);
        expect(next.feedback.terrainContacts).not.toContain('mutation');
    });
    it('corrodes a numbered cube once and erodes a wall without inventing rewards',()=>{
        const s=fresh();s.board.nextPiece=3;s.board.fields=[{type:'corrosive',r:4,c:2},{type:'corrosive',r:4,c:4}];
        s.board.blocks=[block('wall',4,4,-2)];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.blocks.find(x=>x.id==='wall')).toMatchObject({val:-1,isCorroded:true});
        const cube=done.snapshot.board.blocks.find(x=>x.id!=='wall');expect(cube).toMatchObject({val:2,isCorroded:true});
        expect(done.snapshot.encounter.wallet).toBe(0);
        const next=launch(d,readDraft(d),0);expect(next.ok).toBe(true);
        expect(next.snapshot.board.blocks.find(x=>x.id===cube.id)).toEqual(cube);
        expect(next.snapshot.board.blocks.find(x=>x.id==='wall').val).toBe(-1);
        expect(next.feedback.terrainContacts).not.toContain('corrode');expect(next.feedback.terrainContacts).not.toContain('erode');
    });
    it('absorbs a direct drop at the first hole, and a wall crossing a separate hole while settling',()=>{
        const s=fresh();s.board.fields=[{type:'blackhole',r:2,c:2},{type:'blackhole',r:3,c:0}];
        s.board.blocks=[block('wall',1,0,-2)];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.blocks).toEqual([]);
        expect(done.snapshot.encounter).toMatchObject({score:0,wallet:0,energy:{spent:1}});
        const effects=done.feedback.motion.flatMap(f=>f.effects??[]);
        expect(effects).toContainEqual({type:'absorb',r:2,c:2,values:{value:1}});
        expect(effects).toContainEqual({type:'absorb',r:3,c:0,values:{value:-2}});
        expect(done.feedback.terrainContacts).toEqual(['absorb','absorb']);
    });
    it('rejects forged contact flags and occupied black holes',()=>{
        const s=fresh();s.board.blocks=[{...block('a',4,0,1),isMutated:false}];expect(validDraft(s)).toBe(false);
        s.board.blocks=[block('a',4,0,1)];s.board.fields=[{type:'blackhole',r:4,c:0}];expect(validDraft(s)).toBe(false);
    });
    it('replays a random nebula contact exactly after a failed commit',()=>{
        const s=fresh();s.board.nextPiece=8;s.board.fields=[{type:'nebula',r:4,c:2}];
        const a=db(),b=db(),pa=pending(s,a),pb=pending(s,b),expected=commit(a,pa);
        expect(expected.ok).toBe(true);b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(commit(b,readDraft(b)).raw).toBe(expected.raw);
    });
});


describe('Remaining original environmental mechanics, fixture-only',()=>{
    it('refracts a real cube into two lower-value cubes and persists the contact guard',()=>{
        const s=fresh();s.board.nextPiece=4;s.board.fields=[{type:'prism',r:4,c:2}];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.blocks.map(b=>b.val).sort()).toEqual([3,3]);
        expect(done.snapshot.board.blocks.filter(b=>b.isPrismed)).toHaveLength(2);
        expect(done.feedback.terrainContacts).toContain('refract');
        expect(done.snapshot.encounter.score).toBe(0);
        const next=stageDraft(d,{expectedRaw:done.raw,expectedRevision:done.snapshot.revision,command:{kind:'launch',lane:0,rotation:null}});
        const again=commit(d,next);expect(again.ok).toBe(true);
        expect(again.feedback.terrainContacts).not.toContain('refract');
    });
    it('deflects an existing falling cube sideways on actual settling',()=>{
        const s=fresh();s.board.blocks=[block('falling',0,1,4)];s.board.fields=[{type:'repulsor',r:2,c:1}];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.blocks.find(b=>b.id==='falling')).toMatchObject({r:4,c:0,val:4});
        expect(done.feedback.terrainContacts).toContain('repulse');
    });
    it('emits white hole once on rotation, expires fields and does not invent gold or energy',()=>{
        const s=fresh();s.board.fields=[{type:'whitehole',r:1,c:0}];s.board.rotationRemaining=1;s.board.nextRotationDelta=90;
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.fields).toEqual([]);expect(done.snapshot.board.blocks).toHaveLength(2);
        expect(done.feedback.terrainContacts).toEqual(['emission']);expect(done.snapshot.encounter.energy.spent).toBe(1);
        expect(done.snapshot.encounter.wallet).toBe(0);
    });
    it('consumes a portal exchange once on rotation and replays the same choice after failure',()=>{
        const s=fresh();s.board.blocks=[block('a',4,0,3),block('b',4,4,5)];
        s.board.rotationRemaining=1;s.board.nextRotationDelta=90;s.board.rotationHazard='portal';
        const a=db(),b=db(),pa=pending(s,a),pb=pending(s,b),done=commit(a,pa);
        expect(done.ok).toBe(true);expect(done.snapshot.board.rotationHazard).toBeNull();
        expect(done.feedback.terrainContacts).toEqual(['exchange']);
        expect(done.snapshot.board.blocks.map(b=>b.val).sort()).toEqual([1,3,5]);
        b.fail(true);expect(commit(b,pb).error).toBe('storage-write');b.fail(false);
        expect(commit(b,readDraft(b)).raw).toBe(done.raw);
    });
    it('freezes a real numbered piece only once at rotation',()=>{
        const s=fresh();s.board.rotationRemaining=1;s.board.nextRotationDelta=90;s.board.rotationHazard='ice';
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.rotationHazard).toBeNull();expect(done.snapshot.board.blocks[0].isFrozen).toBe(true);
        expect(done.feedback.terrainContacts).toEqual(['freeze']);
    });
});


describe('Canonical terrain generation and administrative boundaries',()=>{
    it('matches exact phase thresholds and weights with a scripted RNG',()=>{
        const rng=(...values)=>()=>{if(!values.length)throw Error('Unexpected RNG draw');return values.shift();};
        expect(planTerrain([],1,rng())).toEqual({fields:[],instant:null});
        expect(planTerrain([],2,rng(.59,0))).toEqual({fields:[{type:'hotzone',r:0,c:0}],instant:null});
        expect(planTerrain([],3,rng(.6))).toEqual({fields:[],instant:null});
        expect(planTerrain([],4,rng(.99,.39,0))).toEqual({fields:[],instant:'ice'});
        expect(planTerrain([],5,rng(.99,.4))).toEqual({fields:[],instant:null});
        expect(planTerrain([],6,rng(.99,.59,3.1/7,0))).toEqual({fields:[{type:'blackhole',r:0,c:0}],instant:null});
        expect(planTerrain([],9,rng(.79,0,0,0,0,.6)).fields).toHaveLength(4);
        expect(planTerrain([],10,rng(.94,0,0,0,0,.79,8.1/9,0)).fields.map(x=>x.type)).toEqual(['hotzone','hotzone','hotzone','hotzone','repulsor']);
    });
    it('generates only legal free distinct cells with seeded reproducibility across all phase tiers',()=>{
        const blocks=[block('a',2,2,1),block('wall',4,4,-2)];
        const raw=JSON.stringify(blocks),observed=new Set();
        for(let phase=1;phase<=12;phase++)for(let i=0;i<100;i++){
            const seed=terrainSeed('tier-'+i,phase,5);
            const a=planTerrain(blocks,phase,createSeededRng(seed)),b=planTerrain(blocks,phase,createSeededRng(seed));
            expect(a).toEqual(b);expect(validTerrain(a.fields)).toBe(true);
            expect(a.fields.every(f=>!blocks.some(b=>b.r===f.r&&b.c===f.c))).toBe(true);
            expect(a.fields.filter(f=>f.type!=='hotzone')).toHaveLength(a.fields.some(f=>f.type!=='hotzone')?1:0);
            if(phase<4){expect(a.instant).toBeNull();expect(a.fields.every(f=>f.type==='hotzone')).toBe(true);}
            for(const field of a.fields)observed.add(field.type);if(a.instant)observed.add(a.instant);
        }
        expect(observed.size).toBe(10);expect(JSON.stringify(blocks)).toBe(raw);
    });
    it('keeps shield purge administrative even when ordinary settling would land in a hole',()=>{
        const blocks=[...Array.from({length:5},(_,c)=>block('entry'+c,0,c,c===0?1:8)),block('high',2,0,4)];
        const plan=planShieldPurge(blocks,0,{forbiddenCells:[{r:4,c:0}]});
        expect(plan.removedIds).toEqual(['entry0']);
        expect(plan.hasLegalEntry).toBe(true);
        expect(plan.blocks.some(b=>b.r===4&&b.c===0)).toBe(false);
        expect(plan.blocks.find(b=>b.id==='high')).toMatchObject({r:2,c:0,val:4});
    });
});


describe('Mixed terrain stress and committed travel traces',()=>{
    it('replays 336 combinations of two fields, four orientations and three seeds without invalid state',()=>{
        const types=['hotzone','stasis','nebula','corrosive','blackhole','prism','repulsor','whitehole'];
        let total=0;
        for(let i=0;i<types.length;i++)for(let j=i+1;j<types.length;j++)for(const angle of [0,90,180,270])for(let seed=0;seed<3;seed++){
            const s=createInitialReactorDraft({runId:'mixed-'+total,seed:'mixed-'+seed});
            const cell=(r,c)=>mapVisualToBoardCoords(c,r,angle);
            s.board.angle=angle;s.board.nextPiece=4;
            s.board.blocks=[{id:'a',...cell(4,0),val:2,isFrozen:false},{id:'b',...cell(4,4),val:5,isFrozen:false}];
            s.board.fields=[{type:types[i],...cell(4,2)},{type:types[j],...cell(3,2)}];
            if(seed===2){s.board.rotationRemaining=1;s.board.nextRotationDelta=90;}
            const a=db(),b=db(),pa=pending(s,a),pb=pending(s,b),original=pa.raw;
            const x=commit(a,pa),y=commit(b,pb);
            expect(x.ok,JSON.stringify({i,j,angle,seed,error:x.error})).toBe(true);
            expect(y.raw).toBe(x.raw);expect(JSON.stringify(pa.snapshot)).toBe(original);
            expect(validDraft(x.snapshot)).toBe(true);
            expect(x.snapshot.encounter.energy.spent).toBe(1);
            const {blocks,fields}=x.snapshot.board;
            expect(new Set(blocks.map(q=>q.id)).size).toBe(blocks.length);
            expect(new Set(blocks.map(q=>q.r+':'+q.c)).size).toBe(blocks.length);
            expect(blocks.every(q=>!fields.some(v=>v.type==='blackhole'&&v.r===q.r&&v.c===q.c))).toBe(true);
            const plan=motionPlan(x.feedback.motion);
            expect(plan.reduce((n,step)=>n+step.ms,0)).toBeLessThanOrEqual(1800);
            total++;
        }
        expect(total).toBe(336);
    },60000);
    it('shows the actual settled absorption endpoint and real repulsor waypoints',()=>{
        const s=fresh();s.board.blocks=[block('falling',0,1,4),block('lost',0,4,5)];
        s.board.fields=[{type:'repulsor',r:2,c:1},{type:'blackhole',r:3,c:4}];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        const sprites=motionPlan(done.feedback.motion).flatMap(f=>f.sprites);
        expect(sprites.find(q=>q.id==='lost'&&q.removed).to).toEqual({r:3,c:4});
        expect(sprites.some(q=>q.id==='falling'&&q.path.some(v=>v.r===2&&v.c===0))).toBe(true);
    });
    it('absorbs a prism fragment born in a black hole without double counting or rewards',()=>{
        const s=fresh();s.board.nextPiece=4;
        s.board.fields=[{type:'prism',r:4,c:2},{type:'blackhole',r:3,c:2}];
        // Direct launch is deliberately stopped above a hole; place the
        // parent beside it and launch elsewhere to exercise settling contact.
        s.board.blocks=[block('parent',4,2,4)];
        const d=db(),p=initializeDraft(d,s);expect(p.ok).toBe(true);
        const staged=stageDraft(d,{expectedRaw:p.raw,expectedRevision:p.snapshot.revision,command:{kind:'launch',lane:0,rotation:null}});
        const done=commit(d,staged);expect(done.ok).toBe(true);
        expect(done.feedback.terrainContacts).toEqual(['refract','absorb']);
        expect(done.snapshot.board.blocks.find(q=>q.id==='parent')).toMatchObject({val:3,isPrismed:true});
        expect(done.snapshot.board.blocks).toHaveLength(2);expect(done.snapshot.encounter.wallet).toBe(0);
    });
});

describe('Expanded environment progression and original wall tiers',()=>{
    it('maps every P14 phase to explicit thermal/malus and wall-count thresholds',()=>{
        const rows=campaignForId(P14_CAMPAIGN_ID).phases;
        expect(rows.map(row=>campaignDifficultyPhase(row.phase,P14_CAMPAIGN_ID))).toEqual([1,2,3,4,5,6,7,8,8,9,10,11,11,12]);
        const profiles=rows.map(row=>terrainSchedule(campaignDifficultyPhase(row.phase,P14_CAMPAIGN_ID)));
        expect(profiles.map(x=>x.thermalChance)).toEqual([0,.6,.6,.6,.6,.8,.8,.8,.8,.8,.95,.95,.95,.95]);
        expect(profiles.map(x=>x.thermalCount)).toEqual([0,1,2,2,2,3,3,3,3,4,4,4,4,4]);
        expect(profiles.map(x=>x.malusChance)).toEqual([0,0,0,.4,.4,.6,.6,.6,.6,.6,.8,.8,.8,.8]);
        expect(profiles[3].malusPool).toEqual(['ice','corrosive','stasis']);
        expect(profiles[5].malusPool).toEqual(['ice','ice','nebula','blackhole','portal','corrosive','stasis']);
        expect(profiles[10].malusPool).toEqual(['ice','nebula','blackhole','portal','corrosive','stasis','whitehole','prism','repulsor']);
        expect(rows.map(row=>reactorWallCount('core_standard:equilibrium',campaignDifficultyPhase(row.phase,P14_CAMPAIGN_ID)))).toEqual([0,0,1,2,2,3,3,4,4,4,5,5,5,6]);
    });
    it.each([[P14_CAMPAIGN_ID,P14_ATLAS],[P16_CAMPAIGN_ID,P16_ATLAS]])('restores correct resistance and marked-wall exception across %s',(campaignId,atlasMode)=>{
        const layout=campaignForId(campaignId);
        for(const row of layout.phases){
            const args={atlasMode,phase:row.phase,campaignId};
            const tier=Math.floor(row.anchor),values=[.1,.35,.65,.9].map(n=>entryWallValue(args,()=>n));
            expect(values).toEqual(tier<5?[-1,-1,-1,-1]:tier<7?[-2,-2,-1,-1]:[-3,-2,-2,-1]);
            expect(entryWallValue({...args,marked:true},()=>{throw Error('marked wall must not draw RNG');})).toBe(-1);
        }
        expect(entryWallValue({atlasMode:FULL_ATLAS,phase:5},()=>{throw Error('legacy no draw');})).toBe(-1);
        expect(entryWallValue({atlasMode:FULL_ATLAS,phase:6},()=>{throw Error('legacy no draw');})).toBe(-1);
        expect(entryWallValue({atlasMode:FULL_ATLAS,phase:7},()=>.1)).toBe(-3);
    });
});

describe('Sector A environmental ecology',()=>{
    const id=P14_SECTOR_CAMPAIGN_ID;
    it('preserves all legacy and boss terrain draws while establishing distinct ordinary-sector schedules',()=>{
        const layout=campaignForId(id);
        for(const row of layout.phases){
            const reference=terrainSchedule(Math.floor(row.anchor));
            expect(campaignTerrainSchedule(row.phase,P14_GROWTH_CAMPAIGN_ID)).toEqual(reference);
            if(row.boss||row.sector==='fracture')expect(campaignTerrainSchedule(row.phase,id)).toEqual(reference);
        }
        for(const p of [4,5])expect(campaignTerrainSchedule(p,id)).toMatchObject({thermalChance:1,thermalCount:2,malusChance:.4,malusPool:['ice','corrosive','corrosive','stasis']});
        for(const p of [7,8,9])expect(campaignTerrainSchedule(p,id)).toMatchObject({malusChance:.65,malusPool:['ice','nebula','nebula','blackhole','portal','portal','corrosive','stasis','prism','prism']});
        for(const p of [11,12,13])expect(campaignTerrainSchedule(p,id).malusPool).toEqual(['ice','nebula','blackhole','blackhole','portal','corrosive','stasis','whitehole','whitehole','prism','repulsor','repulsor']);
    });
    it('uses the real planner, preserves permanent fields, never overlaps walls, and defers on a full board',()=>{
        const blocks=[block('wall',4,4,-2),block('a',2,1,1)],permanent=[{type:'hotzone',r:2,c:2}];
        for(let p=1;p<=14;p++)for(let seed=0;seed<60;seed++){
            const difficulty=campaignDifficultyPhase(p,id),schedule=campaignTerrainSchedule(p,id);
            const make=()=>planTerrain(blocks,difficulty,createSeededRng(terrainSeed('sector-'+seed,p,3)),permanent,schedule);
            const result=make();
            expect(result).toEqual(make());expect(validTerrain(result.fields)).toBe(true);
            expect(result.fields[0]).toEqual(permanent[0]);
            expect(result.fields.slice(1).every(f=>!blocks.some(b=>b.r===f.r&&b.c===f.c))).toBe(true);
            if(p===4||p===5)expect(result.fields.filter(f=>f.type==='hotzone')).toHaveLength(3);
        }
        const full=Array.from({length:25},(_,i)=>block('full-'+i,Math.floor(i/5),i%5,1));
        expect(planTerrain(full,4,createSeededRng('full'),[],campaignTerrainSchedule(4,id)).fields).toEqual([]);
    });
    it('exposes early prism and exchange using exact pool indices, not new collision mechanics',()=>{
        const rng=(...values)=>()=>{if(!values.length)throw Error('Unexpected RNG draw');return values.shift();};
        const probability=campaignTerrainSchedule(7,id);
        expect(planTerrain([],7,rng(.99,.1,.45),[],probability).instant).toBe('portal');
        expect(planTerrain([],7,rng(.99,.1,.95,0),[],probability).fields).toEqual([{type:'prism',r:0,c:0}]);
        const entropy=campaignTerrainSchedule(11,id);
        expect(planTerrain([],9,rng(.99,.1,.99,0),[],entropy).fields).toEqual([{type:'repulsor',r:0,c:0}]);
    });
});

describe('Prism lineage termination',()=>{
    it('marks both children in Reactor without changing the Classic default',()=>{
        const fields=[{type:'prism',r:4,c:2}];
        for(const inheritPrismGuard of [false,true]){
            const blocks=[block('parent',4,2,4)];
            const step=applyGravityStep(blocks,'down',{gridHazards:fields,rng:createSeededRng('prism-lineage'),inheritPrismGuard});
            expect(step.events.filter(e=>e.key==='refract')).toHaveLength(1);
            expect(blocks.map(q=>q.val)).toEqual([3,3]);
            expect(blocks.filter(q=>q.isPrismed)).toHaveLength(inheritPrismGuard?2:1);
            blocks[1].val=4;blocks[1].r=4;blocks[1].c=2;blocks[0].c=0;
            const next=applyGravityStep(blocks,'down',{gridHazards:fields,rng:createSeededRng('prism-lineage-next'),inheritPrismGuard});
            expect(next.events.filter(e=>e.key==='refract')).toHaveLength(inheritPrismGuard?0:1);
        }
    });
    it('retains the prism guard on a fused descendant, even with an unmarked center',()=>{
        const s=fresh();s.board.nextPiece=1;
        s.board.blocks=[block('a',4,0,1),{...block('b',4,1,1),isPrismed:true}];
        s.board.fields=[{type:'hotzone',r:4,c:0}];
        const d=db(),done=commit(d,pending(s,d));expect(done.ok).toBe(true);
        expect(done.snapshot.board.blocks).toHaveLength(1);
        expect(done.snapshot.board.blocks[0]).toMatchObject({id:'a',val:2,isPrismed:true});
        expect(readDraft(d).snapshot).toEqual(done.snapshot);
    });
});
