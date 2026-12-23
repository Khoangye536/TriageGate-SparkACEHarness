import path from 'node:path'
import fs from 'node:fs'
import {root,sha,read,save,atomic,hashJSON} from './util.mjs'
import {parseCSV,toCSV} from './io.mjs'
import {CATEGORIES} from './engine.mjs'
import {checkTicket} from './policy.mjs'
const template=fs.readFileSync(path.join(root,'src/review.html'),'utf8')
const marker='<script type="application/json" id="payload">'
export function render(rows,meta){
  const json=JSON.stringify({rows,meta}).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026')
  return template.replace('__DATA__',()=>json)
}
export function convert(items,run){
  const statuses=run.records.flatMap(r=>Array(r.count).fill(r.status))
  if(items.length!==run.labels.length||items.length!==statuses.length)throw Error('Missing batch')
  return items.map((t,i)=>checkTicket(t,run.labels[i],statuses[i]))
}
function table(rows) {
  return rows.map(r=>({ticket_id:r.ticket_id,subject:r.subject,priority:r.priority,category:r.category,owner:r.owner,
    action:r.action,missing:r.missing.join(' + '),conflict:r.conflict?'YES':'NO',needs_review:r.review?'YES':'NO',
    reason:r.reasons.join(' '),source:r.basis,engine:r.mode,spark_priority:r.model?.priority||'',spark_category:r.model?.category||''}))
}
export function verify(dir) {
  const report=read(path.join(dir,'run.json'))
  const get=name=>{
    const b=fs.readFileSync(path.join(dir,name))
    if(sha(b)!==report.hashes[name])throw Error('Hash mismatch: '+name)
    return b.toString('utf8')
  }
  const csv=get('queue.csv'),html=get('review.html'),trace=JSON.parse(get('trace.json'))
  const start=html.indexOf(marker)+marker.length
  const {rows,meta}=JSON.parse(html.slice(start,html.indexOf('</script>',start)))
  const [, ...cells]=parseCSV(csv)
  const ids=rows.map(r=>r.ticket_id)
  if(!rows.length||cells.length!==rows.length||rows.length!==report.total||new Set(ids).size!==rows.length||
      hashJSON(ids)!==report.ids||meta.id!==report.id||trace.labels.length!==report.total||report.review!==rows.filter(r=>r.review).length)throw Error('Row totals or identifiers mismatch')
  if(!csv.startsWith('\uFEFF')||toCSV(table(rows))!==csv)throw Error('CSV content mismatch')
  for(const [i,r] of rows.entries()){
    if(!ids[i]||cells[i][0]!==ids[i]||!/^P[1-3]$/.test(r.priority)||!CATEGORIES.includes(r.category)||
      !r.owner||!r.action||hashJSON(r.model)!==hashJSON(trace.labels[i])||
      ((r.missing.length||r.conflict||r.mode==='fallback'||r.priority==='P1')&&!r.review)||
      (r.review&&!r.reasons.length))throw Error('Invalid row '+(i+1))
  }
  return report
}
export function publish(input,run,target,clock=new Date()) {
  const rows=convert(input.items,run)
  const count=f=>rows.filter(f).length
  const fallback=count(r=>r.mode==='fallback'),spark=count(r=>r.mode==='spark')
  const id=hashJSON([input.source,run.labels,rows.map(r=>[r.category,r.priority,r.action,r.mode,r.reasons])])
  const meta={id,time:clock.toISOString(),profile:run.cfg.profile,device:run.cfg.device,threads:run.cfg.threads,
    engine:spark?'Spark 1.7B · '+spark+'/'+rows.length+' yêu cầu':fallback?'Dự phòng · Không có kết quả AI':'Quy tắc cục bộ · Không chạy AI',
    notice:fallback?'Có '+fallback+' yêu cầu chuyển sang quy tắc dự phòng. '+(run.reason||'Hãy kiểm tra các dòng này.'):''}
  if(run.reason==='Phát lại kết quả có sẵn')meta.engine='Bản phát lại · '+meta.engine
  if(spark&&run.records.every(r=>r.hit)&&!run.reason)meta.engine='Bộ nhớ đệm · '+meta.engine
  const name=clock.toISOString().replace(/[:.]/g,'-')+'-'+id.slice(0,8)
  const dir=path.join(target,name),stage=fs.mkdtempSync(path.join(target,'.working-'))
  const report={version:2,...meta,source:input.source,ids:hashJSON(rows.map(r=>r.ticket_id)),total:rows.length,
    spark,fallback,review:count(r=>r.review),changed:count(r=>r.changed),conflict:count(r=>r.conflict),missing:count(r=>r.missing.length),
    cache_hits:run.records.filter(r=>r.hit).length,groups:run.records.length,
    inference_ms:run.records.reduce((n,r)=>n+(r.hit?0:r.result?.ms||0),0),hashes:{}}
  const write=(name,s)=>{atomic(path.join(stage,name),s);report.hashes[name]=sha(s)}
  write('queue.csv',toCSV(table(rows)))
  write('review.html',render(rows,meta))
  write('trace.json',JSON.stringify(run,null,2)+'\n')
  save(path.join(stage,'run.json'),report)
  verify(stage)
  fs.renameSync(stage,dir)
  save(path.join(target,'latest.json'),{name,id})
  return {dir,report}
}
