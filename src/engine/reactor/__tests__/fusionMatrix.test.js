import {describe,it,expect} from 'vitest';
import {createSeededRng} from '../../prng';
import {mapVisualToBoardCoords,getGravityDir} from '../../grid';
import {createInitialReactorDraft,resolveReactorBoard} from '../boardResolver.js';
import {initializeDraft,stageDraft,commitDraft,validDraft} from '../saveDraft.js';
import {reactorFusions,scoreFusion} from '../fusionRules.js';
import {motionPlan} from '../motion.js';
import {REACTOR_RULES} from '../rules.js';

const ids=['discount','critical_mass','permafrost','diagonal','mobius_strip','assimilation','sequencer'];
const angles=[0,90,180,270];
const block=(id,r,c,val,isFrozen=false)=>({id,r,c,val,isFrozen});
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const positioned=(id,r,c,val,isFrozen,angle)=>({id,...mapVisualToBoardCoords(c,r,angle),val,isFrozen});
const field=(type,r,c,angle)=>({type,...mapVisualToBoardCoords(c,r,angle)});
describe('Mixed fusion families: deterministic stress matrix',()=>{
    it('checks all 128 subsets, four orientations and three level/board seeds (1536 candidate cases)',()=>{
        let cases=0,groups=0,sequenceCount=0,assimilationCount=0,paradoxCount=0;
        for(let mask=0;mask<128;mask++)for(const angle of angles)for(let seed=0;seed<3;seed++){
            const relics=ids.flatMap((id,i)=>mask&(1<<i)?[{id,level:seed+1}]:[]);
            const rng=createSeededRng('fusion-matrix-'+seed);
            const values=[1,2,3,4,5,6,7,8,0,-2];
            const blocks=[];
            for(let r=1;r<5;r++)for(let c=0;c<5;c++){
                if(rng()<.75)blocks.push(positioned('b'+r+'-'+c,r,c,values[Math.floor(rng()*values.length)],rng()<.12,angle));
            }
            // Deliberate hotzone/stasis contact on distinct coordinates.
            const fields=[field('hotzone',4,1,angle),field('stasis',2,3,angle)];
            const frozen=Object.freeze(blocks.map(Object.freeze)),before=JSON.stringify(frozen);
            const ctx={combo:seed+1,multiplier:1.5,rotationFactor:1};
            const a=reactorFusions(frozen,getGravityDir(angle),relics,fields,null,ctx);
            const b=reactorFusions(structuredClone(frozen),getGravityDir(angle),relics,fields,null,ctx);
            expect(a).toEqual(b);expect(JSON.stringify(frozen)).toBe(before);
            const consumed=new Set();let prior=Infinity;
            for(const q of a.fusions){
                groups++;if(q.isSequential)sequenceCount++;if(q.isAssimilation)assimilationCount++;if(q.isParadox)paradoxCount++;
                const score=scoreFusion(q,relics,fields,ctx).points;
                expect(Number.isSafeInteger(score)&&score>=0&&score<=prior).toBe(true);prior=score;
                expect(q.group).toContain(q.center);
                for(const cube of q.group){
                    expect(consumed.has(cube.id)).toBe(false);consumed.add(cube.id);
                    expect(cube.val>=0).toBe(true);
                    expect(fields.some(f=>f.type==='stasis'&&f.r===cube.r&&f.c===cube.c)).toBe(false);
                    if(!relics.some(r=>r.id==='permafrost'))expect(cube.isFrozen).toBe(false);
                }
                if(q.isAssimilation){
                    const positive=q.group.filter(b=>b.val>0).map(b=>b.val);
                    const cap=relics.find(r=>r.id==='assimilation').level===1?1:2;
                    expect(Math.max(...positive)-Math.min(...positive)).toBeLessThanOrEqual(cap);
                    expect(q.val).toBe(Math.max(...positive));
                }
            }
            expect(a.targetedBlockIds).toEqual(consumed);cases++;
        }
        expect(cases).toBe(1536);expect(groups).toBeGreaterThan(0);
        // Report actual coverage rather than equate number of cases to events.
        console.log('Fusion candidate matrix',JSON.stringify({cases,groups,sequenceCount,assimilationCount,paradoxCount}));
    },60000);
    it('commits and replays all 21 relic pairs × four orientations × three fixture boards (252 actions)',()=>{
        let cases=0,actualFusions=0;
        for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(const angle of angles)for(let k=0;k<3;k++){
            const relics=[{id:ids[i],level:k+1},{id:ids[j],level:3-k}];
            const s=createInitialReactorDraft({runId:'mixed-fusion-'+cases,seed:'mixed-fusion-'+k,relics});
            s.board.angle=angle;
            const fixture=k===0?[[4,0,1,false],[4,1,2,false]]:k===1?[[4,0,5,false],[4,1,6,false]]:
                [[4,0,1,true],[4,1,-2,false],[4,3,1,false],[4,4,1,false]];
            s.board.blocks=fixture.map(([r,c,v,ice],idx)=>positioned('b'+idx,r,c,v,ice,angle));
            s.board.nextPiece=[3,6,1][k];s.board.maxBlock=Math.max(s.board.nextPiece,...s.board.blocks.map(b=>b.val));
            s.board.fields=[field('hotzone',4,0,angle)];
            if(k===2){s.board.rotationRemaining=1;s.board.nextRotationDelta=90;}
            const a=storage(),b=storage();
            const prepare=db=>{const r=initializeDraft(db,s);expect(r.ok).toBe(true);
                return stageDraft(db,{expectedRaw:r.raw,expectedRevision:r.snapshot.revision,command:{kind:'launch',lane:2,rotation:null}});};
            const pa=prepare(a),pb=prepare(b);expect(pa.ok).toBe(true);expect(pb.ok).toBe(true);
            const original=JSON.stringify(pa.snapshot);
            const resolution=resolveReactorBoard(pa.snapshot,pa.snapshot.pending.command);
            expect(JSON.stringify(pa.snapshot)).toBe(original);
            const commit=(db,p)=>commitDraft(db,{expectedRaw:p.raw,resolve:resolveReactorBoard});
            const x=commit(a,pa),y=commit(b,pb);
            expect(x.ok,JSON.stringify({relics,angle,k,error:x.error})).toBe(true);expect(y.ok).toBe(true);
            expect(x.raw).toBe(y.raw);expect(validDraft(x.snapshot)).toBe(true);
            expect(x.snapshot.board.launchCount).toBe(1);expect(x.snapshot.encounter.energy.spent).toBe(1);
            expect(x.snapshot.encounter.eventFragments).toBeLessThanOrEqual(1);
            expect(x.snapshot.board.diagonalGold).toBeLessThanOrEqual(20);
            expect(resolution.evidence.waves).toBeLessThanOrEqual(REACTOR_RULES.cascadeLimit);
            const groups=resolution.events.filter(e=>e.type==='fusion');actualFusions+=groups.length;
            expect(resolution.evidence.score).toBeGreaterThanOrEqual(groups.reduce((sum,g)=>sum+g.points,0));
            for(const wave of new Set(groups.map(g=>g.wave))){
                const cells=groups.filter(g=>g.wave===wave).flatMap(g=>g.ids);
                expect(new Set(cells).size).toBe(cells.length);
            }
            const {blocks}=x.snapshot.board;
            expect(new Set(blocks.map(q=>q.id)).size).toBe(blocks.length);
            expect(new Set(blocks.map(q=>q.r+':'+q.c)).size).toBe(blocks.length);
            expect(blocks.length).toBeLessThanOrEqual(s.board.blocks.length+1);
            const frames=motionPlan(x.feedback.motion);
            expect(frames.reduce((sum,f)=>sum+f.ms,0)).toBeLessThanOrEqual(850);
            expect(x.feedback.motion.length).toBeLessThanOrEqual(12);
            cases++;
        }
        expect(cases).toBe(252);expect(actualFusions).toBeGreaterThan(0);
        console.log('Fusion transaction matrix',JSON.stringify({cases,actualFusions}));
    },60000);
});
