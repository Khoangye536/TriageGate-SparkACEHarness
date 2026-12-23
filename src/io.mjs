import fs from 'node:fs'
import path from 'node:path'
import {sha} from './util.mjs'

export const LIMIT=32*1024*1024,MAX=20000
const FIELDS=['ticket_id','subject','description','customer_email','account_tier','order_id','invoice_id','created_at']
const unsafe=/^[\s\u0000-\u001f\uFEFF]*[=+@\-＝＋－＠]/u
function clean(x) { return x.trim().normalize('NFC') }
export function parseCSV(src) {
  const text=src.replace(/^\uFEFF/,'')
  const rows=[]
  let row=[],s='',quoted=false,closed=false
  const field=()=>{if(row.length>=100)throw Error('CSV có quá nhiều cột');row.push(s);s='';closed=false}
  const line=()=>{field();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>MAX+1)throw Error('CSV vượt giới hạn dòng')}
  for(let i=0;i<text.length;i++){
    const ch=text[i]
    if(quoted){
      if(ch!=='"')s+=ch
      else if(text[i+1]==='"'){s+='"';i++}
      else{quoted=false;closed=true}
    }else if(ch===',')field()
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;line()}
    else if(closed)throw Error('CSV sai dấu nháy ở dòng dữ liệu '+(rows.length+1))
    else if(ch==='"'){
      if(s)throw Error('CSV có dấu nháy thừa')
      quoted=true
    }else s+=ch
  }
  if(quoted)throw Error('CSV chưa đóng dấu nháy')
  if(s||row.length||closed)line()
  return rows
}
export function parseInput(text,format){
  if(Buffer.byteLength(text)>LIMIT)throw Error('Giới hạn đầu vào 32 MiB')
  text=text.replace(/^\uFEFF/,'')
  let rows
  if(format==='csv'){
    const [head,...all]=parseCSV(text)
    const cols=(head||[]).map(x=>clean(x).toLowerCase())
    if(!cols.includes('ticket_id')||cols.includes('')||cols.length!==new Set(cols).size)throw Error('Kiểm tra tiêu đề CSV và cột ticket_id')
    rows=all.map((r,i)=>{
      if(r.length!==cols.length)throw Error('CSV lệch cột tại bản ghi '+(i+1))
      return Object.fromEntries(cols.map((col,k)=>[col,r[k]]))
    })
  }else if(['jsonl','ndjson','json'].includes(format)){
    try{rows=format==='json'?JSON.parse(text):text.split(/\r?\n/).filter(x=>x.trim()).map(x=>JSON.parse(x))}
    catch{throw Error('JSON không hợp lệ. Kiểm tra định dạng và dấu phẩy.')}
  }else throw Error('Chỉ nhận JSON, JSONL, NDJSON hoặc CSV UTF-8')
  if(!Array.isArray(rows)||!rows.length||rows.length>MAX)throw Error('Cần từ 1 đến 20.000 ticket')
  const ids=new Set()
  return rows.map((row,i)=>{
    const fail=why=>{throw Error('Bản ghi '+(i+1)+': '+why)}
    if(!row||typeof row!=='object'||Array.isArray(row))fail('cần một đối tượng')
    const obj={}
    for(const k of FIELDS){
      let v=row[k]??''
      if(['ticket_id','order_id','invoice_id'].includes(k)&&Number.isSafeInteger(v))v=String(v)
      if(typeof v!=='string'||v.length>(k==='description'?16000:512)||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(v))fail('kiểm tra trường '+k)
      obj[k]=clean(v)
    }
    if(!/^[\p{L}\p{N}][\p{L}\p{N}_.:/-]{0,95}$/u.test(obj.ticket_id))fail('ticket_id trống hoặc không hợp lệ')
    if(ids.has(obj.ticket_id))fail('ticket_id trùng')
    ids.add(obj.ticket_id)
    return obj
  })
}
export function loadInput(file){
  const info=fs.statSync(file)
  if(!info.isFile()||info.size>LIMIT)throw Error('Chọn tệp dữ liệu tối đa 32 MiB')
  const bytes=fs.readFileSync(file)
  const items=parseInput(new TextDecoder('utf8',{fatal:true}).decode(bytes),path.extname(file).slice(1).toLowerCase())
  return {items,source:sha(bytes)}
}
export function toCSV(rows){
  const keys=Object.keys(rows[0])
  const escape=v=>{
    let s=String(v??'')
    if(unsafe.test(s))s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+keys.join(',')+'\r\n'+rows.map(r=>keys.map(k=>escape(r[k])).join(',')).join('\r\n')+'\r\n'
}
