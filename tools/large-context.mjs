import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {prepare,loadInput,plan,processBatches,publish,verify} from '../src/index.mjs'
import {read,save,root} from '../src/util.mjs'
const opts={engine:'spark',device:'cpu',fresh:true,threads:3}
const setup=await prepare(opts)
if(setup.hw.free<1.8)throw Error('Close unused programs before the large-context CPU trial')
const cfg=plan({cores:32,total:64,free:40,gpu:0},{...opts,batch:28})
const trial='CPU with large-context settings only. Simulated profile selection. Actual hardware in hw. No GPU.'
const input=loadInput(path.join(root,'data/extended.json'))
const gold=read(path.join(root,'tests/extended.expected.json'))
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tg-context-'))
try{
  const ts=performance.now()
  const run=await processBatches(input.items,opts,{...setup,cfg},dir)
  const report=verify(publish(input,run,dir).dir)
  const metric=k=>run.labels.filter((x,i)=>x[k]===gold[i][k]).length
  const result={trial,hw:run.hw,cfg,total_ms:Math.round(performance.now()-ts),groups:run.records.length,checked:report.total,spark:report.spark,raw_priority:metric('priority'),raw_categories:metric('category'),cache:report.cache_hits}
  console.log(result)
  if(report.total!==24||report.spark!==24||report.cache_hits!==0)throw Error('Large-batch verification failed')
  save(path.join(root,'validation','context-8192.json'),{...result,run})
}finally{fs.rmSync(dir,{recursive:true,force:true})}
