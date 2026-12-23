import {evaluate} from '../tools/qualify.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {read} from '../src/util.mjs'
import {loadInput} from '../src/index.mjs'
const items=loadInput('data/extended.json').items,gold=read('tests/extended.expected.json')
const base=read('validation/words-extended.json')
test('machine qualification distinguishes a fresh run from a replay or degraded model',()=>{
  assert.equal(evaluate(items,gold,base,base).status,'PASS')
  const clone=structuredClone(base)
  clone.records[0].hit=true
  assert.equal(evaluate(items,gold,clone,base).status,'FAIL')
  const wide=read('validation/context-8192.json').run
  assert.equal(evaluate(items,gold,wide,base).status,'REVIEW')
  assert.throws(()=>evaluate(items,gold.slice(1),base,base))
})
