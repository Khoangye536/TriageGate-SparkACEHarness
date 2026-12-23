import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {read,root,save,sha} from '../src/util.mjs'
import {convert,promptFor,parseAnswer} from '../src/index.mjs'
import * as abbreviated from '../validation/abbreviated/engine.mjs'

import {checkTicket as oldPolicy} from '../validation/before-policy.mjs'
import {checkTicket as auditPolicy} from '../validation/frozen/policy.mjs'

const expectedOriginal=['P1 outage','P1 billing','P2 auth-security','P2 bug','P3 account-admin','P3 how-to','P2 bug','P3 compliance','- billing','- incomplete','P3 feature-request','P1 billing']
function cases(name){
  const file=path.join(root,'data',name+'.json')
  const items=read(file)
  const gold=name==='sample_tickets'?expectedOriginal.map((s,i)=>({ticket_id:items[i].ticket_id,priority:s.split(' ')[0],category:s.split(' ')[1],conflict:i>=10,missing:i===8?['customer_email','order_id']:i===9?['account_tier','description']:[]})):read(path.join(root,'tests',name==='validation'?'expected.json':name+'.expected.json'))
  assert.deepEqual(items.map(t=>t.ticket_id),gold.map(t=>t.ticket_id))
  return {items,gold}
}
function assess(name,mode,policy,override){
  const {items,gold}=cases(name)
  const run=override??read(path.join(root,'validation',mode+name+'.json'))
  const word=mode==='words-'
  let i=0
  for(const group of run.records){
    const slice=items.slice(i,i+group.count)
    assert.equal(group.status,'spark')
    assert.equal(group.result.prompt_sha256,sha((word?promptFor:abbreviated.promptFor)(slice)))
    const actual=(word?parseAnswer:abbreviated.parseAnswer)(group.result.text,group.count)
    assert.deepEqual(actual,run.labels.slice(i,i+group.count))
    i+=group.count
  }
  assert.equal(i,gold.length)
  const output=policy?items.map((t,i)=>policy(t,run.labels[i],'spark')):convert(items,run)
  const metric=(a,k)=>a.reduce((n,r,i)=>n+Number(r[k]===gold[i][k]),0)
  const mismatches=output.flatMap((r,i)=>{
    const g=gold[i],bad=[]
    for(const key of ['category','priority','conflict'])if(g[key]!=='-'&&r[key]!==g[key])bad.push(key)
    if([...r.missing].sort().join()!==[...g.missing].sort().join())bad.push('missing')
    return bad.length?[{id:g.ticket_id,bad,predicted:[r.priority,r.category],expected:[g.priority,g.category],review:r.review}]:[]
  })
  return {set:name,variant:word?'words':'codes',total:gold.length,with_priority:gold.filter(g=>g.priority!=='-').length,
    ms:run.records.reduce((n,r)=>n+r.result.ms,0),raw_priority:metric(run.labels,'priority'),raw_categories:metric(run.labels,'category'),
    final_priority:metric(output,'priority'),final_categories:metric(output,'category'),
    review:output.filter(r=>r.review).length,critical_expected:gold.filter(g=>g.priority==='P1').length,
    critical_found:gold.filter((g,i)=>g.priority==='P1'&&output[i].priority==='P1').length,mismatches}
}
const pinfiles=['validation/frozen/policy.mjs','validation/frozen/engine.mjs','data/audit.json','tests/audit.expected.json']
const pins=fs.readFileSync(path.join(root,'validation/audit-pins.txt'),'utf8').trim().split(/\r?\n/)
for(const [i,p] of pinfiles.entries())assert.equal(sha(fs.readFileSync(path.join(root,p))),pins[i].split(' ')[0].toLowerCase())
for(const [source,policy] of [['before-hardening',oldPolicy],['first-audit',auditPolicy]]){
  for(const record of read(path.join(root,'validation',source+'.json'))){
    assert.deepEqual(assess(record.set,record.variant==='words'?'words-':'',policy),record,'Historical mismatch '+source+' / '+record.set)
  }
}
const results=[...['sample_tickets','validation'].flatMap(n=>[assess(n,''),assess(n,'words-')]),assess('extended','words-'),assess('audit','words-')]
const actual=assess('sample_tickets','words-',null,read(path.join(root,'validation/demo.json')).trace)
assert.deepEqual({...actual,ms:results[1].ms},results[1])
const wide=read(path.join(root,'validation/context-8192.json'))
const experiment=assess('extended','words-',null,wide.run)
assert.equal(experiment.raw_priority,wide.raw_priority)
assert.equal(experiment.raw_categories,wide.raw_categories)
console.table(results.map(({mismatches,...r})=>r))
console.log(results.at(-1).mismatches)
save(path.join(root,'validation/metrics.json'),results)
