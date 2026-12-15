import test from 'node:test';
import assert from 'node:assert/strict';
import {receipt} from './sandbox-receipt.mjs';
import {openSandbox,reserve,importCloudReceipt} from './waffo-test.mjs';
test('Cloud test receipt validation, privacy, offline catch-up and duplicate protection',()=>{
 const db=openSandbox(':memory:');
 const cfg={store:'store',product:'product',title:'gift'};
 const input=reserve(db,cfg,'Emma','effort');
 const id=input.orderMerchantExternalId;
 const data={orderId:'o',paymentId:'p',orderMerchantExternalId:id,orderMetadata:input.metadata,
   paymentStatus:'succeeded',orderStatus:'completed',productName:'gift',amount:'4.99',currency:'USD',buyerEmail:'parent@example.com'};
 const e={mode:'test',eventType:'order.completed',eventId:'event',storeId:'store',data};
 const parse=obj=>receipt(obj,cfg.store,cfg.product,cfg.title);
 for(const change of [{mode:'prod'},{storeId:'other'},{eventType:'other'}])assert.equal(parse({...e,...change}),null);
 for(const change of [{amount:'0.01'},{currency:'JPY'},{productId:'wrong'},{orderMetadata:{}},{paymentStatus:'failed'}])
   assert.equal(parse({...e,data:{...data,...change}}),null);
 const saved=parse(e);
 assert.deepEqual(saved,{preview:id,order:'o',payment:'p',event:'event'});
 const row={...saved,ord:saved.order};
 assert.throws(()=>importCloudReceipt(db,cfg,id,{...row,preview:'other'}));
 importCloudReceipt(db,cfg,id,row);
 importCloudReceipt(db,cfg,id,row);
 assert.throws(()=>importCloudReceipt(db,cfg,id,{...row,payment:'wrong'}));
 assert.equal(db.prepare('SELECT count(*) n FROM delivery WHERE ready=0').get().n,1);
 db.close();
});
