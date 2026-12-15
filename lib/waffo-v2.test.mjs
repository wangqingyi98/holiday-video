import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,mkdirSync,rmSync,readdirSync,linkSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {openSandbox,reserve,reconcileTest} from './waffo-test.mjs';
import {serverFor} from './waffo-server.mjs';

const stock=resolve('.wonderpost/stock/v2/review');
const hashes=JSON.parse(readFileSync('fulfillment/v2-manifest.json'));
test('Reconcile all V2 combinations and check both downloads', {skip:!existsSync(stock)},async t=>{
 const base=mkdtempSync(resolve('.wonderpost/matrix-'));
 const root=join(base,'waffo');
 mkdirSync(root);
 for(const [choice,files] of Object.entries(hashes)){
  const dir=join(base,'stock/v2/review',choice);
  mkdirSync(dir,{recursive:true});
  for(const file of Object.keys(files)) linkSync(join(stock,choice,file),join(dir,file));
 }
 const db=openSandbox(join(root,'test.sqlite'));
 const server=serverFor(db,root,()=>null,null);
 t.after(()=>{server.close();db.close();rmSync(base,{recursive:true,force:true})});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const config={store:'s',product:'p',title:'gift'};
 const amount={currency:'USD',total:'4.99',subtotal:'4.99',taxAmount:'0.00'};
 assert.equal(Object.keys(hashes).length,42);
 for(const choice of Object.keys(hashes)){
  const [name,moment]=choice.split('-');
  const {orderMerchantExternalId}=reserve(db,config,name,moment);
  const order={id:'o-'+choice,status:'completed',currency:'USD',priceSnapshot:amount,orderMerchantExternalId};
  const pay={id:'p-'+choice,orderId:order.id,orderMerchantExternalId,status:'succeeded',refundStatus:'none',snapshotAmountDetails:amount};
  for(const bad of [{refundStatus:'refunded'},{orderId:'other'},{snapshotAmountDetails:{...amount,total:'2.00'}}])
    assert.throws(()=>reconcileTest(db,config,order,{...pay,...bad}));
  reconcileTest(db,config,order,pay);
  reconcileTest(db,config,order,pay);
 }
 execFileSync('python',['-c',`from pathlib import Path
import sys,sqlite3
from waffo_local import process
base=Path(sys.argv[1])
with sqlite3.connect(base/'waffo/test.sqlite') as db:
 for order, in db.execute('SELECT order_id FROM previews').fetchall():
  process(base,order)
  process(base,order)`,base],{cwd:'fulfillment'});
 assert.equal(readdirSync(join(root,'outbox')).length,42);
 const rows=db.prepare('SELECT name,moment,token FROM previews JOIN delivery ON preview=id WHERE sent=1').all();
 assert.equal(rows.length,42);
 for(const {name,moment,token} of rows){
  for(const [file,hash] of Object.entries(hashes[name+'-'+moment])){
   const res=await fetch('http://127.0.0.1:'+server.address().port+'/download/'+token+'/'+file);
   assert.equal(res.status,200);
   assert.equal(createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex'),hash);
  }
 }
});
