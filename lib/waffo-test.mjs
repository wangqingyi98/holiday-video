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
  return db;
}

export function reserve(db, config, name) {
  if (!['Mia','Avery'].includes(name)) throw Error('Unknown sample');
  const id = randomUUID();
  db.prepare('INSERT INTO previews(id,name,store,product,product_name) VALUES(?,?,?,?,?)')
    .run(id,name,config.store,config.product,config.title);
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
  db.exec('BEGIN IMMEDIATE');
  try {
    const p=db.prepare('SELECT * FROM previews WHERE id=?').get(d.orderMerchantExternalId);
    if (!p || p.store!==event.storeId || d.orderMetadata?.preview_id!==p.id ||
        d.orderMetadata.product!==p.product || d.productName!==p.product_name ||
        (d.productId!==undefined && d.productId!==p.product)) return 422;
    if (p.order_id) return p.order_id===d.orderId && p.payment===d.paymentId ? 204 : 409;
    db.prepare('UPDATE previews SET order_id=?,payment=?,event=? WHERE id=?')
      .run(d.orderId,d.paymentId,event.eventId,p.id);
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
