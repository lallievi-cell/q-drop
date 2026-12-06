import {describe,it,expect} from 'vitest';
import {projectStation} from '../stationProjection.js';
const missing={ok:false,error:'missing'};
const saved=(pending=null)=>({ok:true,snapshot:{pending,encounter:{contract:{phase:6}}}});
describe('Genesis station projection',()=>{
    it('never turns a valid or invalid ordinary draft into a new-run action',()=>{
        expect(projectStation({draft:saved(),echoAvailable:true})).toEqual({kind:'resume',phase:6});
        expect(projectStation({draft:saved(),receiptState:'pending'})).toEqual({kind:'claim',phase:6});
        expect(projectStation({draft:saved(),receiptState:'claimed'})).toEqual({kind:'result',phase:6});
        expect(projectStation({draft:saved({command:{kind:'launch'}}),receiptState:'pending'}).kind).toBe('resume');
        for(const error of ['invalid-json','invalid-draft','storage-read'])expect(projectStation({draft:{ok:false,error},echoAvailable:true})).toEqual({kind:'recover'});
    });
    it('uses the independent ECHO slot or starts a new expedition only when ordinary storage is missing',()=>{
        expect(projectStation({draft:missing})).toEqual({kind:'first'});
        expect(projectStation({draft:missing,returning:true})).toEqual({kind:'new'});
        expect(projectStation({draft:missing,echoAvailable:true})).toEqual({kind:'echo'});
    });
});