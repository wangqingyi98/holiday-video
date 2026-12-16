import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

test('seven opening slots use exact files and fail closed on missing or identical clips',t=>{
  const temp=mkdtempSync(join(tmpdir(),'wonderpost-map-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const raw=join(temp,'raw'),out=join(temp,'build')
  mkdirSync(raw)
  const build=()=>spawnSync(process.execPath,[fileURLToPath(new URL('build.mjs',import.meta.url)),out,raw])
  const names=['mia','avery','oliver','emma','noah','olivia','liam']
  // Unique file markers only. Browser playback and spoken names require actual footage.
  const marker=name=>Buffer.from('0000ftyp'+name)
  for(const name of names.slice(0,-1))writeFileSync(join(raw,name+'.mp4'),marker(name))
  assert.notEqual(build().status,0)
  writeFileSync(join(raw,'liam.mp4'),marker('mia'))
  assert.match(String(build().stderr),/Duplicate name clips/)
  writeFileSync(join(raw,'liam.mp4'),marker('liam'))
  assert.equal(build().status,0)
  for(const name of names){
    assert.deepEqual(readFileSync(join(out,name+'.mp4')),marker(name))
    assert(readFileSync(join(out,name+'.html'),'utf8').includes("v.src='"+name+".mp4'"))
  }
})
