import {createHash} from 'node:crypto';
import {WaffoPancake} from '@waffo/pancake-ts';
import {receipt} from '../lib/sandbox-receipt.mjs';

export function initCheckout(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS trials(
    id TEXT PRIMARY KEY REFERENCES gifts(id) ON DELETE CASCADE,
    recipient TEXT, started INTEGER, revoked INTEGER DEFAULT 0)`);
  sql.exec('CREATE TABLE IF NOT EXISTS reversals(id TEXT, ord TEXT, PRIMARY KEY(id,ord))');
}

// The merchant key selects the environment. Pin only a separately verified test credential.
export function testCheckout(env, fetchImpl) {
  if (!env.TEST_KEY || !env.TEST_MERCHANT || !env.PRODUCT || !env.STORE || !env.TITLE ||
      env.TEST_PIN !== createHash('sha256').update(env.TEST_KEY).digest('hex')) return null;
  const client = new WaffoPancake({
    merchantId: env.TEST_MERCHANT, privateKey: env.TEST_KEY, environment:'test', fetch:fetchImpl
  });
  return async (id,email,origin) => {
    const {checkoutUrl} = await client.checkout.anonymous.create({
      productId:env.PRODUCT, currency:'USD', orderMerchantExternalId:id,
      metadata:{preview_id:id,product:env.PRODUCT}, buyerEmail:email, lockBuyerEmail:true,
      successUrl:origin+'/order', expiresInSeconds:3600
    }, {idempotencyKey:id});
    const url = new URL(checkoutUrl);
    if (url.protocol!=='https:' || url.username || url.password ||
        !['pancake.waffo.ai','checkout.waffo.ai'].includes(url.host)) throw Error('Unexpected checkout host');
    return url.href;
  };
}

// Only called after verification of the raw webhook signature.
export function paymentChange(event, env) {
  const d = event?.data;
  if (event?.eventType==='refund.succeeded') {
    if (!env.STORE || event.mode!=='test' || event.storeId!==env.STORE ||
        !/^[a-f0-9-]{36}$/.test(d?.orderMerchantExternalId) || !d.orderId) return null;
    return {refund:true, preview:d.orderMerchantExternalId, order:d.orderId};
  }
  const row = receipt(event,env.STORE,env.PRODUCT,env.TITLE);
  return row && {...row, email:typeof d.buyerEmail==='string' ? d.buyerEmail.trim().toLowerCase() : ''};
}

export function saveChange(sql, change) {
  const {preview,order,payment,event,email} = change;
  if (change.refund) {
    sql.exec('INSERT OR IGNORE INTO reversals VALUES(?,?)',preview,order);
    return true;
  }
  const trial = sql.exec('SELECT * FROM trials WHERE id=?',preview).toArray()[0];
  if (trial && (!trial.started || trial.revoked || trial.recipient!==email)) return false;
  sql.exec('INSERT OR IGNORE INTO receipts VALUES(?,?,?,?,unixepoch())',preview,order,payment,event);
  const saved = sql.exec('SELECT * FROM receipts WHERE preview=?',preview).toArray()[0];
  return saved?.ord===order && saved.payment===payment;
}
