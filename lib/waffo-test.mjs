import {readFileSync} from 'node:fs';
const catalog=JSON.parse(readFileSync(new URL('../fulfillment/v2-manifest.json',import.meta.url)));
export function available(name,moment){
  return typeof name==='string' && typeof moment==='string' &&
    /^[A-Za-z]+$/.test(name) && /^[a-z]+$/.test(moment) && Object.hasOwn(catalog,name+'-'+moment);
}

import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID } from 'node:crypto';
import { verifyWebhook } from '@waffo/pancake-ts';

export function openSandbox(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS previews (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, store TEXT NOT NULL, product TEXT NOT NULL,
      product_name TEXT NOT NULL, order_id TEXT UNIQUE, payment TEXT UNIQUE, event TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS delivery (
      preview TEXT PRIMARY KEY REFERENCES previews(id), token TEXT UNIQUE NOT NULL,
      expires INTEGER NOT NULL, ready INTEGER DEFAULT 0, sent INTEGER DEFAULT 0, review_hash TEXT);`);
  if(!db.prepare('PRAGMA table_info(previews)').all().some(c=>c.name==='moment'))
    db.exec('ALTER TABLE previews ADD COLUMN moment TEXT');
  return db;
}

export function reserve(db, config, name, moment) {
  if (!available(name,moment)) throw Error('Unknown sample');
  const id = randomUUID();
  db.prepare('INSERT INTO previews(id,name,store,product,product_name,moment) VALUES(?,?,?,?,?,?)')
    .run(id,name,config.store,config.product,config.title,moment);
  return {productId:config.product, currency:'USD', orderMerchantExternalId:id,
    metadata:{preview_id:id,product:config.product}};
}

export function acceptPayment(db,raw,signature,publicKey) {
  if (!publicKey) return 503;
  let event;
  try {
    verifyWebhook(raw,signature,{publicKey});
    event=JSON.parse(raw);
  } catch { return 400; }
  const d=event?.data;
  if (event?.mode!=='test' || event.eventType!=='order.completed' ||
      d?.paymentStatus!=='succeeded' || d.orderStatus!=='completed' ||
      d.currency!=='USD' || d.amount!=='4.99' ||
      (d.chargedAmount!==undefined && d.chargedAmount!=='4.99') ||
      ![event.eventId,d.paymentId,d.orderId,d.orderMerchantExternalId].every(
        x=>typeof x==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(x))) return 422;
  const p=db.prepare('SELECT * FROM previews WHERE id=?').get(d.orderMerchantExternalId);
  if (!p || p.store!==event.storeId || d.orderMetadata?.preview_id!==p.id ||
      d.orderMetadata.product!==p.product || d.productName!==p.product_name ||
      (d.productId!==undefined && d.productId!==p.product)) return 422;
  return record(db,p.id,d.orderId,d.paymentId,event.eventId);
}

// CLI test reconciliation is never exposed through HTTP. Keep its provenance distinct.
export function reconcileTest(db,config,order,payment){
  const id=order.orderMerchantExternalId;
  const p=db.prepare('SELECT * FROM previews WHERE id=?').get(id);
  if(!p || !available(p.name,p.moment) || p.store!==config.store || p.product!==config.product ||
     p.product_name!==config.title || ![order.id,payment.id].every(x=>typeof x==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(x)) ||
     payment.orderMerchantExternalId!==id || payment.orderId!==order.id ||
     order.status!=='completed' || order.currency!=='USD' || payment.status!=='succeeded' ||
     payment.refundStatus!=='none' || ![order.priceSnapshot,payment.snapshotAmountDetails].every(
       a=>a?.currency==='USD' && a.total==='4.99' && a.subtotal==='4.99' && a.taxAmount==='0.00'))
    throw Error('Unmatched sandbox receipt');
  const status=record(db,id,order.id,payment.id,'lookup:'+payment.id);
  if(status!==204)throw Error('Conflicting sandbox receipt');
}

export function importCloudReceipt(db,config,id,row){
  const p=db.prepare('SELECT * FROM previews WHERE id=?').get(id);
  if(!p || !available(p.name,p.moment) || p.store!==config.store || p.product!==config.product ||
     p.product_name!==config.title || row?.preview!==id ||
     ![row.ord,row.payment,row.event].every(x=>typeof x==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(x)))
    throw Error('Cloud receipt mismatch');
  if(record(db,id,row.ord,row.payment,'cloud:'+row.event)!==204)throw Error('Conflicting receipt');
}

function record(db,id,orderId,paymentId,source){
  db.exec('BEGIN IMMEDIATE');
  try {
    const p=db.prepare('SELECT * FROM previews WHERE id=?').get(id);
    if(!p)return 422;
    if (p.order_id) return p.order_id===orderId && p.payment===paymentId ? 204 : 409;
    db.prepare('UPDATE previews SET order_id=?,payment=?,event=? WHERE id=?')
      .run(orderId,paymentId,source,p.id);
    db.prepare('INSERT INTO delivery(preview,token,expires) VALUES(?,?,0)')
      .run(p.id,randomBytes(32).toString('hex'));
    db.exec('COMMIT');
    return 204;
  } catch (err) {
    if (err.errcode===2067) return 409;
    throw err;
  } finally {
    if(db.isTransaction) db.exec('ROLLBACK');
  }
}
