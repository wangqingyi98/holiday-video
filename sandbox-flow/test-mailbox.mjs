// Sandbox only. The "transport" ends at a local .eml file, never a network provider.
import {DatabaseSync} from 'node:sqlite'
import {createHash,randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,linkSync,rmSync} from 'node:fs'
import {join} from 'node:path'

const delays=[30_000,120_000,600_000]
const hash=value=>createHash('sha256').update(value).digest('hex')
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)
function message({id,email,ticket,origin,expires,created}){
  const base=origin+'/d/'+ticket+'/'
  return [
    'From: Wonderpost <support@trywonderpost.com>',
    'To: '+email,
    'Subject: [TEST] Your Wonderpost Santa gift is ready',
    'Message-ID: <sandbox-'+id+'@trywonderpost.com>',
    'Date: '+new Date(created).toUTCString(),
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    'Wonderpost sandbox preview. No real payment was taken.',
    '',
    'Your Santa video and printable letter are ready.',
    '',
    'Download the video (MP4)',base+'video.mp4','',
    'Download the letter (PDF)',base+'certificate.pdf','',
    'Save both files before '+new Date(expires).toUTCString()+'.',
    'Keep these links private. Anyone with the links can download the files.',
    'A refund disables the links. For help, contact support@trywonderpost.com.',
    ''
  ].join('\r\n')
}

// A process can die after publishing the file but before committing the receipt.
// Preserve the original file on replay, and refuse to overwrite different contents.
function publish(path,body){
  const tmp=path+'.tmp'
  rmSync(tmp,{force:true})
  try{
    writeFileSync(tmp,body,{flag:'wx',mode:0o600})
    try{linkSync(tmp,path)}
    catch(error){
      if(error.code!=='EEXIST'||readFileSync(path,'utf8')!==body)throw error
    }
  }finally{rmSync(tmp,{force:true})}
}

export function testMailbox({dir,origin,now=Date.now}){
  if(!/^https:\/\/wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev$/.test(origin))throw Error('Expected sandbox origin')
  mkdirSync(dir,{recursive:true,mode:0o700})
  const db=new DatabaseSync(join(dir,'receipts.sqlite'))
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS mail(id TEXT PRIMARY KEY,binding TEXT,created INTEGER,expires INTEGER,
      state TEXT,attempts INTEGER DEFAULT 0,due INTEGER DEFAULT 0,lease TEXT);`)
  const path=id=>join(dir,id+'.eml')
  const run=(sql,...args)=>db.prepare(sql).run(...args)
  const get=id=>db.prepare('SELECT * FROM mail WHERE id=?').get(id)
  function cancel(id){
    if(!validId(id))throw Error('Invalid order')
    run("UPDATE mail SET state='cancelled',lease=NULL WHERE id=? AND state!='cancelled'",id)
    rmSync(path(id),{force:true})
    rmSync(path(id)+'.tmp',{force:true})
  }
  async function preview({id,email,ticket,expires,order},verify){
    if(!validId(id)||!/^[a-z0-9_+-]{1,48}@example[.]com$/.test(email)||
       !/^[a-f0-9]{64}$/.test(ticket)||!Number.isSafeInteger(expires)||!order)throw Error('Invalid test mail')
    const binding=hash(JSON.stringify([origin,email,ticket,order,expires]))
    const at=now(),lease=randomUUID()
    run("INSERT OR IGNORE INTO mail(id,binding,created,expires,state) VALUES(?,?,?,?,'pending')",id,binding,at,expires)
    const row=get(id)
    if(row.binding!==binding)throw Error('Changed test mail')
    if(expires<=at)return cancel(id)
    if(!run(`UPDATE mail SET lease=?,due=? WHERE id=? AND due<=? AND state IN ('pending','retry')`,
      lease,at+240_000,id,at).changes)return
    try{
      const proof=await verify()
      const deadline=proof===true?expires:Math.min(expires,proof)
      if(!Number.isSafeInteger(deadline)||deadline<=now())return cancel(id)
      // Serialize local commit with cancellation and any other desk process.
      db.exec('BEGIN IMMEDIATE')
      try{
        if(get(id).lease===lease){
          publish(path(id),message({id,email,ticket,origin,created:row.created,expires:deadline}))
          run("UPDATE mail SET state='previewed',lease=NULL,attempts=attempts+1,expires=? WHERE id=?",deadline,id)
        }
        db.exec('COMMIT')
      }catch(error){db.exec('ROLLBACK');throw error}
    }catch{
      const delay=delays[row.attempts]
      run('UPDATE mail SET state=?,due=?,lease=NULL,attempts=attempts+1 WHERE id=? AND lease=?',
        delay?'retry':'blocked',now()+(delay||0),id,lease)
    }
  }
  function prune(){
    const at=now()
    for(const {id} of db.prepare("SELECT id FROM mail WHERE expires<=? OR state='cancelled'").all(at))cancel(id)
    run("DELETE FROM mail WHERE state='cancelled' AND expires<?",at-7*86400000)
  }
  function report(){
    const counts={previewed:0,retry:0,blocked:0}
    for(const row of db.prepare('SELECT state,count(*) n FROM mail GROUP BY state').all()){
      if(Object.hasOwn(counts,row.state))counts[row.state]=row.n
    }
    return counts
  }
  return {preview,cancel,prune,report,close:()=>db.close()}
}
