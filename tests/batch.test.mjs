import test from 'node:test'
import assert from 'node:assert/strict'
import {loadInput,plan,chunks} from '../src/index.mjs'
const small={total:8,free:2,cores:8,gpu:0}
const big={total:64,free:42,cores:32,gpu:8}
const medium={total:16,free:8,cores:8,gpu:0}
const sizes=(rows,cfg)=>chunks(rows,cfg).map(g=>g.length)
test('automatic profiles preserve evaluated prompt boundaries across machines',()=>{
  for(const data of ['sample_tickets','validation','extended','audit']){
    const rows=loadInput('data/'+data+'.json').items
    for(const hw of [big,medium]){
      assert.deepEqual(sizes(rows,plan(hw)),sizes(rows,plan(small)))
      assert.equal(plan(hw).batch,6)
    }
  }
})
test('larger batches are explicit and bounded by hardware',()=>{
  const rows=loadInput('data/extended.json').items
  assert.deepEqual(sizes(rows,plan(big)),[6,6,6,6])
  assert.deepEqual(sizes(rows,plan(big,{batch:28})),[24])
  assert.deepEqual([small,medium,big].map(hw=>plan(hw,{batch:32}).batch),[6,14,28])
})
