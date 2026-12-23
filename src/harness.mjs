import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync,spawnSync} from 'node:child_process'
import {StructuredSkillExecutor} from '../vendor/spark-ace-harness/packages/core/src/skills/structured-executor.js'
import {root,hashFile,hashJSON,read,save,sha} from './util.mjs'
import {hardware,plan,promptFor,grammar,parseAnswer,dispatch,chunks} from './engine.mjs'
export const modelHash='7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7'
const runtime=path.join(root,'bridge')
const modulePath=path.join(root,'vendor/spark-ace-harness/packages/core/src/skills/structured-executor.js')
const executor=new StructuredSkillExecutor({directory:runtime})
const skill={id:'support-triage',executor:'operations.json'}
const harness={module:'StructuredSkillExecutor',version:'0.1.0',commit:'45b8d5fa06f744e035667becd115bef1b1b212e1',sha256:sha(fs.readFileSync(modulePath))}
const run=(cmd,args)=>execFileSync(cmd,args,{encoding:'utf8',timeout:15000,windowsHide:true,stdio:['ignore','pipe','pipe']}).trim()
export function parseDevices(summary){
  try {
    const devices=summary.split('\n').filter(s=>/^\s*(cuda|vulkan|metal|rocm|hip)\d*\s*:/i.test(s))
    if(devices.length!==1)return 0
    return Math.floor(Number(devices[0].match(/(\d+)\s*MiB free/i)?.[1]||0)/1024)
  } catch {return 0}
}
function gpuGB(bin){
  const result=spawnSync(bin,['--list-devices'],{encoding:'utf8',timeout:8000,windowsHide:true})
  return result.status===0?parseDevices(result.stdout+'\n'+result.stderr):0
}
export function locations(){
  const name=process.platform==='win32'?'llama-completion.exe':'llama-completion'
  const files=[path.join(root,'runtime',name),path.join(root,'runtime-local',name)]
  return {bin:process.env.SPARK_BIN||files.find(x=>fs.existsSync(x))||files[0],
    model:process.env.SPARK_MODEL||path.join(os.homedir(),'Downloads','Spark-X2.6-1.7B-Q4_K_M.gguf')}
}
export async function prepare(opts) {
  const hw=hardware()
  const cfg=plan(hw,opts)
  if(opts.engine==='rules')return {hw,cfg:{...cfg,device:'cpu'},reason:'rules requested'}
  try{
    const loc=locations()
    if(hw.total<4 || hw.free<0.45)throw Error('Thiếu RAM khả dụng, hãy đóng bớt ứng dụng.')
    if(!fs.existsSync(loc.model))throw Error('Không tìm thấy model Spark.')
    if(!fs.existsSync(loc.bin))throw Error('Không tìm thấy llama-completion. Chạy Chuan-bi.cmd.')
    const bin=fs.realpathSync(loc.bin),model=fs.realpathSync(loc.model)
    const python=fs.realpathSync(process.env.SPARK_PYTHON||run('python',['-I','-c','import sys;print(sys.executable)']))
    const modelSha=await hashFile(model)
    if(modelSha!==modelHash)throw Error('SHA-256 model không khớp.')
    const exeSha=await hashFile(bin)
    const impl=path.join(path.dirname(bin),'llama-completion-impl.dll')
    const implSha=fs.existsSync(impl)?await hashFile(impl):null
    hw.gpu=opts.device==='cpu'?0:gpuGB(bin)
    const identity={modelSha,exeSha,implSha,bridge:sha(fs.readFileSync(path.join(runtime,'execute.py'))),harness}
    return {hw,cfg:plan(hw,opts),python,bin,model,identity}
  }catch(e){
    if(opts.engine==='spark')throw e
    return {hw,cfg:{...cfg,device:'cpu'},reason:e.message.includes('SHA-256')||/^(Không|Thiếu)/.test(e.message)?e.message:'Python hoặc llama.cpp chưa sẵn sàng.'}
  }
}
export async function callSpark(items,cfg,setup,temp,signal) {
  const directory=fs.mkdtempSync(path.join(temp,'job-'))
  const approvals=[]
  const allowed={read:[setup.bin,setup.model],write:['prompt.txt','format.gbnf','codes.txt','runtime.log'].map(f=>path.join(directory,f))}
  async function authorize({tool,targets}) {
    if(!targets.length||targets.some(t=>!allowed[tool]?.some(a=>path.relative(a,t)==='')))throw Error('Undeclared file access')
    approvals.push({tool,targets:targets.map(t=>path.basename(t))})
  }
  const environment={TG_BIN:setup.bin,TG_MODEL:setup.model}
  for(const k of ['SystemRoot','TEMP','TMP','PATH','HOME','USERPROFILE','WINDIR','LANG','LD_LIBRARY_PATH'])if(process.env[k])environment[k]=process.env[k]
  try {
    const result=await executor.execute({skill,baseDirectory:runtime,directory,operation:'classify',
      parameters:{prompt:promptFor(items),grammar:grammar(items.length),count:items.length,cfg},
      python:setup.python,signal,authorize,environment})
    return {...result,approvals}
  } finally {
    for(const f of allowed.write)if(fs.existsSync(f))fs.unlinkSync(f)
    try{fs.rmdirSync(directory)}catch{}
  }
}
export async function processBatches(items,opts,setup,dir,signal=new AbortController().signal,invoke=callSpark) {
  let cfg=setup.cfg,failures=0,reason=setup.reason||null
  const groups=chunks(items,cfg)
  const labels=[],records=[]
  const cache=path.join(dir,'cache')
  fs.mkdirSync(cache,{recursive:true})
  for(const [i,g] of groups.entries()){
    signal.throwIfAborted()
    const key=hashJSON({v:2,cfg,identity:setup.identity,input:g,prompt:promptFor(g),grammar:grammar(g.length)})
    const name=path.join(cache,key+'.json')
    let hit=false,data
    if(setup.identity && !opts.fresh && fs.existsSync(name)){
      try{
        const entry=read(name)
        if(entry.key!==key||entry.digest!==hashJSON(entry.data)||entry.data.status!=='spark'||entry.data.result.prompt_sha256!==sha(promptFor(g)))throw Error('Stale response')
        const decoded=parseAnswer(entry.data.result.text,g.length)
        if(hashJSON(entry.data.labels)!==hashJSON(decoded))throw Error('Stale mapping')
        data=entry.data;hit=true
      }catch{}
    }
    if(!data){
      if(!setup.identity||failures>=2)data={status:opts.engine==='rules'?'rules':'fallback',labels:g.map(()=>null),attempts:[]}
      else{
        data=await dispatch(g,cfg,(group,c)=>invoke(group,c,setup,cache,signal),opts.engine==='spark')
        if(data.status==='spark'){
          save(name,{key,data,digest:hashJSON(data)})
          failures=0
        }else if(++failures>=2)reason='Đã dừng gọi Spark sau 2 lô lỗi liên tiếp. Kết quả dự phòng cần được duyệt.'
        if(cfg.device==='gpu'&&data.attempts.length>1)cfg={...cfg,device:'cpu',micro:32,threads:Math.min(cfg.threads,3),reduced:true}
      }
    }
    labels.push(...data.labels)
    records.push({key,count:g.length,hit,...data})
    opts.progress?.({i:i+1,total:groups.length,processed:labels.length,status:hit?'cache':data.status,ms:data.result?.ms})
  }
  return {labels,records,identity:setup.identity??null,hw:setup.hw,cfg,reason}
}
