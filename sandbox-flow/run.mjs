import {resolve,join} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {ledger} from './ledger.mjs'
import {simulator} from './simulator.mjs'
import {localServer} from './server.mjs'
import {printer,stockFor} from './assets.mjs'
const dir=resolve(fileURLToPath(new URL('../.wonderpost/flow/',import.meta.url)))
const openings=process.env.OPENING_DIR
const root=join(dir,openings?'openings':'public')
mkdirSync(root,{recursive:true})
const [command='start',id]=process.argv.slice(2)
const review=process.env.REVIEW_DIR
const dbPath=join(dir,review?'stock.sqlite':'sample.sqlite')
const gateway=simulator()
if(command!=='start'){
  const book=ledger({file:dbPath,...gateway.config})
  try{
    if(command==='list')console.table(book.list())
    else if(command==='inspect'){
      const o=book.get(id)
      console.log(JSON.stringify({state:o.state,plan:o.plan,items:o.items},null,2))
    }else if(command==='approve'||command==='retry')book[command](id)
    else throw Error('Use start, list, inspect, approve or retry')
  }finally{book.close()}
}else{
  execFileSync(process.execPath,[fileURLToPath(new URL('../sandbox-store/build.mjs',import.meta.url)),root,...(openings?[openings]:[])],{windowsHide:true})
  const output=await printer()
  const book=ledger({file:dbPath,...gateway.config,stock:stockFor(review),render:output.render})
  const deskCode=randomBytes(16).toString('hex')
  const server=localServer({root,book,gateway,usingInventory:!!review,deskCode,openings:!!openings})
  book.prune()
  let lastClean=Date.now()
  let busy=false
  async function tick(){
    if(busy)return
    busy=true
    try{
      if(Date.now()-lastClean>3600000){book.prune();lastClean=Date.now()}
      await book.drain()
    }catch{console.error('Queue unavailable. Check local storage.')}finally{busy=false}
  }
  const timer=setInterval(tick,3000)
  function stop(){
    clearInterval(timer)
    server.close(async()=>{await output.close();book.close()})
  }
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
  server.on('error',err=>{clearInterval(timer);output.close();book.close();console.error(err.code);process.exitCode=1})
  server.listen(4181,'127.0.0.1',()=>{
    writeFileSync(join(dir,'desk-code.txt'),deskCode,{mode:0o600})
    console.log('Local test http://127.0.0.1:4181 · /desk · code in .wonderpost/flow/desk-code.txt · no payments or email')
    tick()
  })
}
