import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parseInput,parseCSV,toCSV,plan,chunks,parseAnswer,promptFor,dispatch,checkTicket,render,verify} from '../src/index.mjs'
const load=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)))
const cases=load('data/validation.json'),gold=load('tests/expected.json')
const ticket=cases[0]
const output=(t,m)=>checkTicket(t,m)
test('custom input and duplicate validation',()=>{
  assert.deepEqual(parseInput(JSON.stringify(cases),'json').map(x=>x.ticket_id),cases.map(x=>x.ticket_id))
  assert.equal(parseInput(cases.map(x=>JSON.stringify(x)).join('\n'),'jsonl').length,16)
  for(const bad of [[],[{}],[ticket,ticket],[{...ticket,description:{}}],[{ticket_id:' '}],[{ticket_id:'=2+2'}]]) assert.throws(()=>parseInput(JSON.stringify(bad),'json'))
})
test('CSV quotes, BOM and formula guards',()=>{
  const a='\ufeffticket_id,subject,description\r\nX-1,"a,b","Hello ""me""\r\nnext line"'
  assert.equal(parseInput(a,'csv')[0].description,'Hello "me"\r\nnext line')
  assert.throws(()=>parseInput('ticket_id,subject\nA,"bad','csv'))
  assert.throws(()=>parseInput('ticket_id,subject,subject\nA,b,c','csv'))
  for(const s of ['=1+1',' +SUM(3)','-1','@ABC','\t=x'])assert.ok(parseCSV(toCSV([{id:'A',s}]))[1][1].startsWith("'"))
})
test('hardware profiles use available headroom, reserve CPU and cap GPU use',()=>{
  const low=plan({total:8,free:1,cores:8,gpu:0}),big=plan({total:64,free:48,cores:32,gpu:16})
  assert.equal(low.device,'cpu');assert.ok(low.threads<=4 && low.micro<big.micro && low.batch===big.batch)
  assert.ok(big.threads<32 && big.batch<=32);assert.equal(big.device,'gpu')
  assert.equal(plan({total:128,free:1,cores:64,gpu:0}).profile,'light')
  assert.equal(plan({total:64,free:40,cores:1,gpu:0},{device:'gpu'}).device,'cpu')
  assert.throws(()=>plan({total:8,free:4,cores:4,gpu:0},{threads:-1}))
})
test('batch bounds, grammar and ID independence',()=>{
  const cfg=plan({total:8,free:2,cores:8,gpu:0})
  const groups=chunks(cases,cfg)
  assert.deepEqual(groups.flat().map(x=>x.ticket_id),cases.map(x=>x.ticket_id))
  assert.ok(groups.every(g=>g.length<=cfg.batch))
  assert.ok(!promptFor(cases).includes('guest1@demo.example'))
  assert.deepEqual(parseAnswer('outage P1\nfeature-request P3 [end of text]',2),[{priority:'P1',category:'outage'},{priority:'P3',category:'feature-request'}])
  for(const x of ['1A\n2P','3H','3H\n0A','1A\n2B\n1A'])assert.throws(()=>parseAnswer(x,2))
})
test('source controls and safe fallback',()=>{
  const fake={priority:'P3',category:'how-to'}
  const locked=output(ticket,fake)
  assert.equal(locked.priority,'P1');assert.ok(locked.review && locked.conflict)
  assert.doesNotMatch(JSON.stringify(locked),/99418|490|45 agents/)
  assert.ok(output(cases[14],fake).review)
  assert.ok(output(cases[4],fake).review)
  assert.equal(output({...ticket,subject:'Great',description:'Production checkout is down again.'},fake).priority,'P1')
  const bad=output({ticket_id:'ZZ-1',subject:'no data',description:'   '},null)
  assert.ok(bad.review && bad.missing.includes('description'))
})
test('reference data stays separate from production logic',()=>{
  assert.equal(cases.length,gold.length)
  assert.ok(cases.every(t=>!('category' in t || 'priority' in t)))
  const code=fs.readdirSync('src').filter(f=>f.endsWith('.mjs')).map(f=>fs.readFileSync('src/'+f,'utf8')).join('\n')
  for(const row of [...cases,...load('data/sample_tickets.json')])assert.ok(!code.includes(JSON.stringify(row.ticket_id)))
  assert.doesNotMatch(code,/expected\.json|TKT-10\d\d/)
})
