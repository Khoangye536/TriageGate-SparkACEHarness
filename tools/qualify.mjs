import path from 'node:path'
import {performance} from 'node:perf_hooks'
import {main} from '../app.mjs'
import {root,read,save} from '../src/util.mjs'
import {loadInput,convert,verify} from '../src/index.mjs'

export function evaluate(items,gold,run,baseline) {
  if(gold.length!==items.length||gold.some((t,i)=>t.ticket_id!==items[i].ticket_id))throw Error('Mẫu không khớp đáp án.')
  const rows=convert(items,run)
  const score=(labels,key)=>labels.filter((t,i)=>t?.[key]===gold[i][key]).length
  const match=key=>score(run.labels,key)
  const counts={priority:match('priority'),category:match('category')}
  const reference={priority:score(baseline.labels,'priority'),category:score(baseline.labels,'category')}
  const failures=[],warnings=[]
  if(run.records.some(r=>r.hit||r.status!=='spark'))failures.push('Có lô chưa chạy Spark mới.')
  if(run.records.some(r=>r.attempts?.some(a=>a.status==='failed')))warnings.push('Có lô phải thử lại. Kiểm tra thiết bị trong trace.json.')
  for(const [i,g] of gold.entries()){
    const r=rows[i]
    if(r.priority!==g.priority||r.category!==g.category||r.conflict!==g.conflict||
       [...r.missing].sort().join()!==[...g.missing].sort().join()||
       ((g.priority==='P1'||g.conflict||g.missing.length)&&!r.review))failures.push(g.ticket_id)
  }
  if(counts.priority<reference.priority||counts.category<reference.category)
    warnings.push('Điểm Spark thấp hơn mốc tham chiếu. Thử lại trên CPU với cấu hình light trước khi dùng.')
  if(run.cfg.reduced)warnings.push('Thiết bị dùng cấu hình thấp hơn yêu cầu.')
  return {status:failures.length?'FAIL':warnings.length?'REVIEW':'PASS',tickets:rows.length,raw:counts,reference,
    final:{priority:score(rows,'priority'),category:score(rows,'category'),review:rows.filter(r=>r.review).length},
    failures,warnings}
}
async function qualify(args) {
  if(args.length%2||args.some((x,i)=>i%2===0?!/^--(profile|device|threads|batch|timeout)$/.test(x):x.startsWith('--')))throw Error('Chỉ nhận --profile, --device, --threads, --batch hoặc --timeout.')
  const file=path.join(root,'data/extended.json')
  const items=loadInput(file).items,gold=read(path.join(root,'tests/extended.expected.json'))
  const baseline=read(path.join(root,'validation/words-extended.json'))
  const start=performance.now()
  const {dir}=await main(['run',file,'--engine','spark','--fresh',...args])
  const checked=verify(dir),run=read(path.join(dir,'trace.json'))
  const result=evaluate(items,gold,run,baseline)
  const report={...result,hardware:run.hw,config:run.cfg,groups:checked.groups,inference_ms:checked.inference_ms,
    wall_ms:Math.round(performance.now()-start),requested_device_by_batch:run.records.map(r=>r.attempts.at(-1)?.device),
    run_id:checked.id,source_sha256:checked.source}
  const out=path.join(dir,'machine-check.json')
  save(out,report)
  console.log(result.status+' · '+checked.total+' yêu cầu · '+checked.groups+' lô · '+(report.wall_ms/1000).toFixed(1)+' giây')
  console.log('Spark đúng mức ưu tiên '+result.raw.priority+'/'+result.tickets+' · đúng nhóm '+result.raw.category+'/'+result.tickets)
  console.log('Sau đối chiếu đúng mức ưu tiên '+result.final.priority+'/'+result.tickets+' · đúng nhóm '+result.final.category+'/'+result.tickets)
  for(const msg of [...result.warnings,...result.failures])console.log(msg)
  console.log(out)
  if(result.status!=='PASS')process.exitCode=result.status==='FAIL'?1:2
}
if(import.meta.main)qualify(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1})
