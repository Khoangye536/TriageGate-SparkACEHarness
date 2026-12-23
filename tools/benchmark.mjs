import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {loadInput,parseInput,checkTicket,hardware,plan,processBatches,publish,verify} from '../src/index.mjs'
import {read,save,sha,root} from '../src/util.mjs'
const inputs=loadInput(path.join(root,'data/validation.json')).items
const count=Number(process.argv[2]||5000)
if(!Number.isInteger(count)||count<16||count>20000)throw Error('Use 16 to 20000 tickets')
const d=fs.mkdtempSync(path.join(os.tmpdir(),'tg-bench-'))
try{
  const hw=hardware()
  const config=plan(hw)
  const data=JSON.stringify(Array.from({length:count},(_,i)=>({...inputs[i%inputs.length],ticket_id:'CASE-'+(1000+i),subject:'['+i+'] '+inputs[i%inputs.length].subject})))
  const ts=performance.now()
  const input={items:parseInput(data,'json'),source:sha(data)}
  const run=await processBatches(input.items,{engine:'rules'},{hw,cfg:config},d)
  const saved=publish(input,run,d)
  const report=verify(saved.dir)
  if(report.total!==count||report.spark!==0||report.review<Math.floor(count/inputs.length))throw Error('Incomplete stress test')
  const result={mode:'rules-only; repeated synthetic templates with unique IDs',count,total_ms:Math.round(performance.now()-ts),peak_rss_mib:Math.round(process.resourceUsage().maxRSS/1024),hardware:hw,groups:report.groups,checked:report.total,bytes:fs.statSync(path.join(saved.dir,'review.html')).size}
  console.log(result)
  save(path.join(root,'validation','stress-'+count+'.json'),result)
}finally{
  fs.rmSync(d,{force:true,recursive:true})
}
