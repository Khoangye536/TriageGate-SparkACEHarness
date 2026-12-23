import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {root,read,save,sha} from './src/util.mjs'
process.chdir(root)
const run=(argv)=>{
  const r=spawnSync(process.execPath,argv,{encoding:'utf8',timeout:180000,windowsHide:true,maxBuffer:8e6})
  if(r.status!==0){console.error(r.stdout,r.stderr);throw Error('Failed '+argv[0])}
  return r.stdout
}
const manifest=read('dev/ecc/sources.json')
const files=Object.keys(manifest.files)
for(const file of files){
  const content=Buffer.from(fs.readFileSync(path.join('dev/ecc',file),'utf8').replaceAll('\r\n','\n'))
  const blob=createHash('sha1').update('blob '+content.length+'\0').update(content).digest('hex')
  assert.equal(blob,manifest.files[file],'ECC file mismatch: '+file)
}
console.log('ECC reference verification:',files.length,'files',manifest.commit)
const sources=['app.mjs',...fs.readdirSync('src').map(f=>'src/'+f),'bridge/execute.py','tools/prepare.py']
for(const f of sources){
  if(f.endsWith('.mjs'))run(['--check',f])
  const txt=fs.readFileSync(f,'utf8')
  assert.ok(!/(?:AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|sk-[a-zA-Z0-9_-]{24,}|-----BEGIN .*PRIVATE KEY-----)/.test(txt),'Possible credential in '+f)
  assert.ok(!/innerHTML\s*=|document\.write\(|\beval\(|shell\s*[:=]\s*(?:true|True)/.test(txt),'Review unsafe execution in '+f)
}
const checks=run(['--test','--experimental-test-coverage','--test-coverage-include=src/*.mjs','--test-coverage-include=app.mjs',
  '--test-coverage-lines=80','--test-coverage-functions=80','--test-coverage-branches=80','--test-concurrency=1',...fs.readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f)])
const clean=checks.replace(/\x1b\[[\d;]*m/g,'')
console.log(clean.split('\n').filter(x=>/tests \d+|pass \d+|fail \d+|skipped \d+|all files/.test(x)).join('\n'))
const grade=run(['tools/score.mjs'])
console.log(grade)
const scores=read('validation/metrics.json')
for(const s of scores.filter(v=>v.variant==='words')){
  assert.deepEqual(s.mismatches,[])
  assert.equal(s.critical_found,s.critical_expected)
  assert.equal(s.final_categories,s.total)
  assert.equal(s.final_priority,s.with_priority)
}
const {verify}=await import('./src/report.mjs')
const sample=verify('validation')
assert.equal(sample.hashes['review.html'],sha(fs.readFileSync('Xem-mau.html')))
const demo=read('validation/demo.json')
assert.deepEqual(demo.trace,read('validation/trace.json'))
assert.equal(demo.source,sha(fs.readFileSync('data/sample_tickets.json')))
assert.equal(demo.trace_sha256,sha(JSON.stringify(demo.trace)))
assert.equal(demo.trace.records.reduce((n,r)=>n+r.count,0),12)
assert.ok(demo.trace.records.every(r=>r.status==='spark'&&!r.hit))
const result={node:process.version,ecc_commit:manifest.commit,ecc_files:files.length,
  tests:clean.match(/tests (\d+)/)?.[1],pass:clean.match(/pass (\d+)/)?.[1],coverage:clean.split('\n').find(l=>l.includes('all files'))?.trim(),
  scope:'Node application and src modules. Browser DOM simulated. Python bridge exercised via subprocess. No GPU benchmark.',
  source_sha256:Object.fromEntries(sources.map(f=>[f,sha(fs.readFileSync(f))]))}
save('validation/verification.json',result)
console.log('OK – local verification complete.')
