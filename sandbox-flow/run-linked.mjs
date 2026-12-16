import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {localServer} from './server.mjs'
import {printer,stockFor} from './assets.mjs'
import {ledger} from './ledger.mjs'
import {linkedDesk} from './linked.mjs'
import {testMailbox} from './test-mailbox.mjs'

const labels=process.argv.slice(2)
if(!labels.length||!process.env.REVIEW_DIR||labels.some(l=>!/^[a-z0-9][a-z0-9-]{1,31}$/.test(l)))throw Error('Set REVIEW_DIR and specify test labels')
const read=name=>JSON.parse(readFileSync('.wonderpost/waffo/'+name+'.json','utf8'))
const {origin,token}=read('cloud')
if(!/^https:\/\/wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev$/.test(origin))throw Error('Expected test service')
const entries=new Map(labels.map(label=>{
  const {id,ticket}=read('trial-'+label)
  if(!/^[a-f0-9-]{36}$/.test(id)||!/^[a-f0-9]{64}$/.test(ticket))throw Error('Invalid entry')
  return [id,{ticket,label}]
}))
const dir='.wonderpost/flow/'
mkdirSync(dir,{recursive:true})
const output=await printer()
const book=ledger({linked:true,file:dir+'linked.sqlite',stock:stockFor(process.env.REVIEW_DIR),render:output.render})
const mailbox=testMailbox({dir:dir+'test-mail',origin})
const link=linkedDesk({book,entries,mailbox,
 call:(id,route,body=null,headers={})=>fetch(origin+'/admin/'+route,{method:'POST',body,
  headers:{...headers,Authorization:'Bearer '+token,'X-Preview':id},redirect:'error',signal:AbortSignal.timeout(90000)}),
 sign:label=>promisify(execFile)('pwsh.exe',['-NoProfile','-File','sandbox-worker/local-sign.ps1','-Labels',label],
   {windowsHide:true,timeout:120000})
})
const deskCode=randomBytes(16).toString('hex')
const server=localServer({book,link,deskCode,usingInventory:true})
let busy=false, timer, lifetime, last=''
async function tick(){
 if(busy)return
 busy=true
 try{
   book.prune()
   await link.tick()
   const state=JSON.stringify(link.report())
   if(last!==state)console.log(state)
   last=state
 }catch{console.error('Sync unavailable')}finally{busy=false}
}
function stop(){
 clearInterval(timer)
 clearTimeout(lifetime)
 server.close(async()=>{await output.close();mailbox.close();book.close()})
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
server.on('error',async err=>{console.error(err.code);await output.close();mailbox.close();book.close();process.exitCode=1})
server.listen(4182,'127.0.0.1',()=>{
 writeFileSync(dir+'linked-code.txt',deskCode,{mode:0o600})
 console.log('Local Waffo test desk http://127.0.0.1:4182/desk · local .eml previews only')
 tick()
 timer=setInterval(tick,15000)
 lifetime=setTimeout(stop,4*3600000)
})
