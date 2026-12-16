import {generateKeyPairSync,sign} from 'node:crypto'
import {testCheckout} from '../sandbox-worker/checkout.mjs'
import {digest} from './ledger.mjs'

// The simulator always owns its keys. Never read .env, real payment settings or external URLs.
export function simulator(){
  const pair=()=>generateKeyPairSync('rsa',{modulusLength:2048,
    privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}})
  const merchant=pair(),platform=pair()
  const store='offline-store'
  const products={
    single:{id:'PROD_'+'a'.repeat(22),title:'Demo single',amount:'4.99'},
    family:{id:'PROD_'+'b'.repeat(22),title:'Demo family',amount:'7.99'}
  }
  const config={publicKey:platform.publicKey,products,store}
  const sessions=new Map()
  async function checkout(order,origin){
    const {id,email,plan}=order
    const product=products[plan]
    if(!product||order.state!=='pending')throw Error('Not purchasable')
    const start=testCheckout({
      STORE:store,PRODUCT:product.id,TITLE:product.title,
      TEST_MERCHANT:'MER_'+'x'.repeat(22),TEST_KEY:merchant.privateKey,TEST_PIN:digest(merchant.privateKey)
    },async (url,options)=>{
      // Intercept the signed SDK request. No HTTP connection to Waffo.
      const b=JSON.parse(options.body)
      if(!url.endsWith('/v1/actions/checkout/create-session')||
        options.headers['X-Idempotency-Key']!==id||!options.headers['X-Signature']||
        b.orderMerchantExternalId!==id||!b.lockBuyerEmail||b.buyerEmail!==email||
        b.productId!==product.id||b.currency!=='USD'||b.metadata.preview_id!==id||
        b.metadata.product!==product.id)throw Error('Unexpected SDK request')
      sessions.set(id,b)
      return Response.json({data:{checkoutUrl:'https://pancake.waffo.ai/test/'+id}})
    })
    await start(id,email,origin)
  }
  function event(order,refund=false){
    const {id,plan,email}=order
    const product=products[plan]
    if(!product)throw Error('Quote only')
    return {mode:'test',storeId:store,eventId:(refund?'refund-':'evt-')+id,
      eventType:refund?'refund.succeeded':'order.completed',
      data:{orderId:'order-'+id,paymentId:'payment-'+id,orderMerchantExternalId:id,
        orderStatus:'completed',paymentStatus:'succeeded',buyerEmail:email,
        productId:product.id,productName:product.title,currency:'USD',
        amount:product.amount,chargedAmount:product.amount,orderMetadata:{preview_id:id,product:product.id}}}
  }
  function signed(e){
    const raw=JSON.stringify(e),stamp=Date.now()
    const sig=sign('RSA-SHA256',Buffer.from(stamp+'.'+raw),platform.privateKey).toString('base64')
    return [raw,'t='+stamp+',v1='+sig]
  }
  return {config,checkout,event,signed,sessions}
}
