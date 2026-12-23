import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {root,read,sha} from './src/util.mjs'
import {loadInput,hardware,plan,prepare,processBatches,publish,verify} from './src/index.mjs'

export function options(args){
  const a=args.slice(),cmd=a.shift()||'help'
  if(!['help','run','doctor','verify','replay','--help'].includes(cmd))throw Error('Dùng node app.mjs help')
  const opts={cmd,engine:'auto',profile:'auto',device:'auto',base:root}
  while(a.length){
    const flag=a.shift()
    if(flag==='--fresh'||flag==='--open'){opts[flag.slice(2)]=true;continue}
    if(!flag.startsWith('--')&&!opts.file){opts.file=path.resolve(flag);continue}
    if(!/^--(engine|device|profile|batch|threads|timeout|base)$/.test(flag)||!a.length)throw Error('Sai tùy chọn '+flag)
    const v=a.shift()
    opts[flag.slice(2)]=['--batch','--threads','--timeout'].includes(flag)?Number(v):v
  }
  if(!['spark','auto','rules'].includes(opts.engine))throw Error('Chọn auto, spark hoặc rules')
  plan(hardware(),opts)
  opts.base=path.resolve(opts.base)
  return opts
}
function claim(dir){
  fs.mkdirSync(dir,{recursive:true})
  const f=path.join(dir,'run.lock')
  const owner=String(process.pid)
  for(let i=0;i<2;i++){
    try{fs.writeFileSync(f,owner,{flag:'wx'});return ()=>{if(fs.readFileSync(f,'utf8')===owner)fs.unlinkSync(f)}}
    catch(e){
      if(e.code!=='EEXIST')throw e
      const value=fs.readFileSync(f,'utf8')
      if(!/^\d+$/.test(value))throw Error('Khóa không hợp lệ. Kiểm tra state/run.lock.')
      try{process.kill(Number(value),0)}catch(err){
        if(err.code==='ESRCH'&&fs.readFileSync(f,'utf8')===value){fs.unlinkSync(f);continue}
      }
      throw Error('Đã có một phiên chạy. Chờ hoàn tất trước khi chạy tiếp.')
    }
  }
  throw Error('Không thể khóa thư mục kết quả.')
}
function health(s){
  console.log('CPU '+s.hw.cpu+' · '+s.hw.cores+' luồng logic')
  console.log('RAM trống '+s.hw.free+' / '+s.hw.total+' GiB · '+s.cfg.profile+' · '+s.cfg.device+' · '+s.cfg.threads+' luồng · tối đa '+s.cfg.batch+' dòng/lô')
  if(s.cfg.reduced)console.log('Đã hạ cấu hình theo tài nguyên khả dụng.')
  console.log(s.identity?'Đã xác minh Spark Q4_K_M.':s.reason)
}
export async function main(args,signal=new AbortController().signal){
  const o=options(args),output=path.join(o.base,'runs'),state=path.join(o.base,'state')
  if(o.cmd==='help'||o.cmd==='--help'){
    console.log('node app.mjs run [file.json|file.csv|file.jsonl] [--engine auto|spark|rules] [--profile auto|light|balanced|power] [--device auto|cpu|gpu] [--threads N] [--batch N] [--timeout seconds] [--base dir] [--fresh] [--open]\nnode app.mjs doctor | verify [run-directory] | replay')
    return
  }
  if(o.cmd==='doctor'){const s=await prepare(o);health(s);return s.cfg}
  if(o.cmd==='verify'){
    let d=o.file
    if(!d){
      const n=read(path.join(output,'latest.json')).name
      if(!/^[a-z0-9-]+$/i.test(n))throw Error('Tên phiên không hợp lệ')
      d=path.join(output,n)
    }
    const r=verify(d)
    console.log('Đã kiểm tra '+r.total+' dòng và 3 mã SHA-256.');return r
  }
  const file=o.file||path.join(root,'data/sample_tickets.json')
  const input=loadInput(file)
  const unlock=claim(state)
  try {
    fs.mkdirSync(output,{recursive:true})
    const stat=fs.statfsSync(output)
    if(stat.bavail*stat.bsize<32*1024*1024+12*fs.statSync(file).size+input.items.length*4500)throw Error('Không đủ dung lượng dự phòng.')
    let run
    if(o.cmd==='replay'){
      const demo=read(path.join(root,'validation/demo.json'))
      if(input.source!==demo.source)throw Error('Dữ liệu khác mẫu đã lưu. Dùng run.')
      run=demo.trace
      if(sha(JSON.stringify(run))!==demo.trace_sha256)throw Error('Dữ liệu mẫu đã thay đổi')
      run.records.forEach(r=>{r.hit=true})
      run.reason='Phát lại kết quả có sẵn'
    }else{
      console.log('Kiểm tra cấu hình và tệp đầu vào…')
      const setup=await prepare(o)
      health(setup)
      o.progress=({i,total,status,processed,ms})=>{
        if(i===total||i<=3||i%Math.max(1,Math.floor(total/50))===0)
          console.log('Lô '+i+'/'+total+' · '+processed+' yêu cầu · '+status+(status==='spark'?' · '+ms+' ms':''))
      }
      run=await processBatches(input.items,o,setup,state,signal)
    }
    signal.throwIfAborted()
    const res=publish(input,run,output)
    const r=res.report
    console.log('Đã kiểm tra '+r.total+' yêu cầu · '+r.review+' cần duyệt · '+r.fallback+' dự phòng · '+r.cache_hits+' lô dùng lại')
    console.log(path.join(res.dir,'review.html'))
    if(o.open&&process.platform==='win32'){
      const explorer=path.join(process.env.SystemRoot||'C:\\Windows','explorer.exe')
      spawn(explorer,[path.join(res.dir,'review.html')],{windowsHide:true,detached:true,stdio:'ignore'}).unref()
    }
    return res
  }finally{unlock()}
}
if(import.meta.main){
  const controller=new AbortController()
  process.once('SIGINT',()=>controller.abort())
  main(process.argv.slice(2),controller.signal).catch(e=>{console.error('TriageGate · '+e.message);process.exitCode=1})
}
