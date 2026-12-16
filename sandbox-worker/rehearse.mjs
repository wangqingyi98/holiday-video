import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
const dir='.wonderpost/waffo/';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const {origin,token}=read(dir+'cloud.json');
if(!/^https:\/\/wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev$/.test(origin))throw Error('Invalid endpoint');
const config=read('.wonderpost/waffo-test.json');
const hash=b=>createHash('sha256').update(b).digest('hex');
const cli=(args,input)=>{
 try{
  const out=JSON.parse(execFileSync(process.execPath,['.wonderpost/waffo-tools/node_modules/@waffo/pancake-cli/dist/index.js',...args,'--json','--no-interactive'],{input,stdio:'pipe',timeout:50000,encoding:'utf8',windowsHide:true}));
  if(!out.ok)throw Error();
  return out.data;
 }catch{throw Error('Waffo CLI failed. Verify test account or order before retrying.')}
};
const [cmd,label]=process.argv.slice(2);
if(!/^[a-z0-9-]{2,32}$/.test(label||''))throw Error('Use a short rehearsal label');
const path=dir+'trial-'+label+'.json';
if(['prepare','invite'].includes(cmd)&&!existsSync(path)){
 writeFileSync(path,JSON.stringify({id:randomUUID(),invite:randomBytes(16).toString('hex'),ticket:randomBytes(32).toString('hex')}),{flag:'wx'});
}
const {id,invite,ticket}=read(path);
const call=(route,body,headers={})=>fetch(origin+'/admin/'+route,{method:'POST',redirect:'error',body,headers:{Authorization:'Bearer '+token,'X-Preview':id,...headers},signal:AbortSignal.timeout(90000)});
async function expect(r,status=200){
 if(r.status!==status)throw Error('Unexpected status '+r.status+' expected '+status);
 return status===200?r.json():null;
}
const auth={'X-Ticket-Hash':hash(ticket)};
const download=f=>fetch(origin+'/d/'+ticket+'/'+f,{redirect:'error'});
if(cmd==='invite'){
  await expect(await call('invite',JSON.stringify({invite:hash(invite)})),204);
  console.log('Private invitation ready. No checkout created.');
}else if(cmd==='prepare'){
 const who=cli(['whoami']);
 if(!who.environmentVerified||who.actualEnvironment!=='test')throw Error('test required');
 const p=cli(['products','get',config.product,'--type','onetime','--store-id',config.store]);
 if(p.storeId!==config.store||p.status!=='active'||p.name!==config.title||!p.prices.some(i=>i.currency==='USD'&&i.priceInfo.amount==='4.99'))throw Error('Product mismatch');
 const dest=resolve(dir,id+'.json');
 if(!existsSync(dest))cli(['checkout','create','--file','-','--yes','--idempotency-key',id,'--output',dest],JSON.stringify({
  productId:config.product,currency:'USD',orderMerchantExternalId:id,metadata:{preview_id:id,product:config.product},successUrl:origin+'/order',expiresInSeconds:3600
 }));
 const out=read(dest);
 const checkout=(out.data??out).checkoutUrl;
 if(!checkout)throw Error('Missing checkout');
 await expect(await call('prepare',JSON.stringify({invite:hash(invite),checkout})),204);
 console.log('Private sandbox session prepared');
}else if(cmd==='open'){
 const server=createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:3197'||req.url!=='/start'||req.method!=='GET'||req.headers['sec-fetch-site']!=='none'){res.writeHead(404).end();return}
  res.writeHead(303,{Location:origin+'/invite/'+invite,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}).end();server.close();
 });
 server.listen(3197,'127.0.0.1',()=>console.log('Open http://127.0.0.1:3197/start once'));
 setTimeout(()=>server.close(),180000).unref();
}else{
 const state=await expect(await call('status'));
 console.log(state);
 if(cmd==='locked'){
  await expect(await call('approve',null,auth),409);
  await expect(await download('video.mp4'),404);
  console.log('Premature release blocked');
 }else if(cmd==='approve'||cmd==='verify'){
  const choice=state.name+'-'+state.moment;
  if(!state.paid||cmd==='approve'&&process.argv[4]!==choice)throw Error('Review matching paid selection first');
  const expected=read('fulfillment/v2-manifest.json')[choice];
  if(cmd==='approve'&&!state.expires){
   await expect(await call('file','wrong file',{'X-File':'certificate.pdf'}),422);
   for(const [file,digest] of Object.entries(expected)){
    const data=readFileSync('.wonderpost/stock/v2/review/'+choice+'/'+file);
    if(hash(data)!==digest)throw Error('Wrong asset');
    await expect(await call('file',data,{'X-File':file}),204);
    console.log('Staged',file);
   }
   await expect(await download('video.mp4'),404);
   console.log('Approved',await expect(await call('approve',null,auth)));
  }
  for(const [file,digest] of Object.entries(expected)){
   const res=await download(file);
   if(!res.ok||hash(Buffer.from(await res.arrayBuffer()))!==digest)throw Error('Download failed '+res.status);
   console.log(file,res.status,'SHA-256 matched');
  }
 }
}
