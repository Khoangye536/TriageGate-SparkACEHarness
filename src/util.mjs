import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
export const root=path.resolve(import.meta.dirname,'..')
export const sha=b=>createHash('sha256').update(b).digest('hex')
export const hashJSON=obj=>sha(JSON.stringify(obj))
export async function hashFile(name){
  const h=createHash('sha256')
  for await (const b of fs.createReadStream(name)) h.update(b)
  return h.digest('hex')
}
export function atomic(name,content) {
  fs.mkdirSync(path.dirname(name),{recursive:true})
  const tmp=name+'.'+randomUUID()+'.part'
  try{
    fs.writeFileSync(tmp,content,{flag:'wx',mode:0o600,flush:true})
    fs.renameSync(tmp,name)
  }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
}
export const save=(name,obj)=>atomic(name,JSON.stringify(obj,null,2)+'\n')
export const read=name=>JSON.parse(fs.readFileSync(name,'utf8').replace(/^\uFEFF/,''))
