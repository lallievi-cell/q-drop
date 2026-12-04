import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const [beforeFile,afterFile]=process.argv.slice(2);
const before=JSON.parse(readFileSync(beforeFile,'utf8')),after=JSON.parse(readFileSync(afterFile,'utf8'));
assert.equal(before.length,after.length);
for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i],label=a.core+'/'+a.policy+'/'+a.seed;
    assert.equal(a.core,b.core,label);assert.equal(a.policy,b.policy,label);assert.equal(a.seed,b.seed,label);
    assert.equal(a.result.trace.length,b.result.trace.length,label+' render count');
    for(let j=0;j<a.result.trace.length;j++)assert.deepEqual(b.result.trace[j],a.result.trace[j],label+' checkpoint '+j);
    assert.deepEqual(b.result,a.result,label+' result');
}
console.info('Exact original gameplay trace parity:',before.length,'runs');
