import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {processBatches,plan,hardware,loadInput,promptFor} from '../src/index.mjs'
import {sha} from '../src/util.mjs'
const hw={total:64,free:40,cores:32,gpu:9}
const mock={identity:{version:'test'},hw,cfg:plan(hw,{batch:1})}
const src=loadInput('data/validation.json')
function temporary(t){
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'tg-fail-'))
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}))
  return d
}
test('two hard failures pause new inference for remaining groups instead of retrying every row',async t=>{
  let calls=0
  const result=await processBatches(src.items,{engine:'auto'},mock,temporary(t),undefined,async()=>{calls++;throw Error('no device')})
  assert.equal(calls,4)
  assert.ok(result.records.every(r=>r.status==='fallback'))
  assert.equal(result.labels.length,src.items.length)
  assert.match(result.reason,/2/)
})
test('one failing GPU must not be retried on all later groups',async t=>{
  let calls=0
  const result=await processBatches(src.items,{engine:'auto'},mock,temporary(t),undefined,async(g,c)=>{
    if(c.device==='gpu'){calls++;throw Error('VRAM unavailable')}
    return {text:'billing P1',ms:1,prompt_sha256:sha(promptFor(g))}
  })
  assert.equal(calls,1)
  assert.ok(result.records.every(r=>r.status==='spark'))
  assert.equal(result.records[0].attempts.length,2)
})
test('a numerically valid looking but corrupted checkpoint is recomputed',async t=>{
  const dir=temporary(t),one=src.items.slice(0,1)
  const predict=async g=>({text:'bug P2',ms:2,prompt_sha256:sha(promptFor(g))})
  const r=await processBatches(one,{engine:'spark'},mock,dir,undefined,predict)
  const f=path.join(dir,'cache',r.records[0].key+'.json')
  fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('bug P2','billing P1'))
  const next=await processBatches(one,{engine:'spark'},mock,dir,undefined,predict)
  assert.equal(next.records[0].hit,false)
  assert.equal(next.labels[0].category,'bug')
})
