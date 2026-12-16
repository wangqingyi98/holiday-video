import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {page} from '../sandbox-call/demo.mjs'
import {compose} from '../sandbox-call/personalize.mjs'

const content={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',webp:'image/webp',mp4:'video/mp4',pdf:'application/pdf'}
const bridge=readFileSync(new URL('client.js',import.meta.url))
function videoResponse(req,send,video){
  const range=req.headers.range
  const headers={'Accept-Ranges':'bytes'}
  if(!range)return send(200,video,content.mp4,headers)
  const parts=range.match(/^bytes=(\d*)-(\d*)$/)
  const size=video.length
  const start=parts?.[1]?Number(parts[1]):Math.max(0,size-Number(parts?.[2]))
  const end=parts?.[1]&&parts[2]?Math.min(size-1,Number(parts[2])):size-1
  if(!parts||(!parts[1]&&!parts[2])||start>end)
    return send(416,'','text/plain',{'Content-Range':'bytes */'+size})
  return send(206,video.subarray(start,end+1),content.mp4,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+size})
}
export function localServer({root,book,gateway,usingInventory=false}){
  const server=createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort
    const origin='http://'+host
    function send(status,data='',type='text/plain',extra={}){
      res.writeHead(status,{'Cache-Control':'private, no-store','Content-Type':type,
        'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
        'Content-Length':Buffer.byteLength(data),...extra})
      res.end(data)
    }
    const json=(status,body)=>send(status,JSON.stringify(body),'application/json')
    if(req.headers.host!==host)return send(403)
    try{
      if(req.method==='POST'){
        if(req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403)
        const chunks=[]
        let size=0
        for await(const c of req){
          size+=c.length
          if(size>8192)return send(413)
          chunks.push(c)
        }
        const body=JSON.parse(Buffer.concat(chunks).toString())
        if(req.url==='/flow/orders'){
          const o=book.reserve(body)
          if(o.state==='pending'&&!gateway.sessions.has(o.id))await gateway.checkout(o,origin)
          return json(200,book.status(o.id))
        }
        const m=req.url.match(/^\/flow\/([a-f0-9-]{36})\/(status|simulate|refund)$/)
        if(!m)return send(404)
        const o=book.get(m[1])
        if(o.key!==body.key)return send(403)
        if(m[2]!=='status'){
          if(o.plan==='custom'||(m[2]==='refund'&&!o.ord))return send(409)
          if(!o.ord&&!gateway.sessions.has(o.id))return send(409)
          const event=gateway.event(o,m[2]==='refund')
          book.webhook(...gateway.signed(event))
          if(m[2]==='simulate')await book.processOne(o.id)
        }
        return json(200,book.status(o.id))
      }
      if(!['GET','HEAD'].includes(req.method))return send(405)
      const gift=req.url.match(/^\/gift\/([a-f0-9]{64})\/(video.mp4|letter.pdf)?$/)
      if(gift){
        const result=book.download(gift[1])
        if(!result)return send(404)
        const {item,pdf,video,sample}=result
        if(gift[2]==='video.mp4')return videoResponse(req,send,video)
        if(gift[2]==='letter.pdf')return send(200,pdf,content.pdf,{'Content-Disposition':'attachment; filename="Santa-letter.pdf"'})
        const html=page(compose(item),'video.mp4')
          .replace('Sample order · No payment or email sent',sample?'20-second name sample · Video scene is illustrative':'Local stock rehearsal · No payment or email sent')
          .replace('<button id="read">','<a href="letter.pdf" download>Save PDF</a><button id="read">')
          .replace('20-second sample',sample?'20-second sample':'35-second gift')
          .replace('</body>',`<script>new ResizeObserver(()=>{for(const t of document.querySelectorAll('#letter text')){
            const w=t.getComputedTextLength();if(w>590)t.setAttribute('font-size',Math.floor(+t.getAttribute('font-size')*590/w))
          }}).observe(document.getElementById('letter'))</script></body>`)
        return send(200,html,content.html)
      }
      if(req.url==='/flow-client.js')return send(200,bridge,content.js)
      const file=req.url==='/'?'index.html':req.url.slice(1)
      if(!/^(?:index\.html|store\.(?:css|js)|santa\.webp|(?:mia|avery|olivia|noah|liam|oliver|emma)\.(?:html|mp4))$/.test(file))return send(404)
      let data=readFileSync(join(root,file))
      if(file==='index.html'){
        data=data.toString().replace('<script defer src="store.js">','<script defer src="flow-client.js"></script><script defer src="store.js">')
          .replace('Private preview','Local sandbox')
          .replace('Test prices in USD · No payment or email · Please use fictional details.',
            'Offline test · No charge or email · Fictional details only. '+(usingInventory?'Local stock checks enabled.':'Only Mia and Avery have sample video. Other names stay on hold.'))
      }
      if(file.endsWith('.mp4'))return videoResponse(req,send,data)
      return send(200,data,content[file.split('.').pop()])
    }catch(e){
      if(e.code==='ENOENT')return send(404)
      return json(422,{error:'Invalid or unavailable test order'})
    }
  })
  return server
}
