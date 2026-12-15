// Only persist opaque identifiers. No email, card data or name selections.
export function receipt(event,store,product,title){
  const d=event?.data;
  if(!store||!product||!title||event?.mode!=='test'||event.storeId!==store||
    event.eventType!=='order.completed'||d?.paymentStatus!=='succeeded'||
    d.orderStatus!=='completed'||d.amount!=='4.99'||d.currency!=='USD'||
    (d.chargedAmount!==undefined&&d.chargedAmount!=='4.99')||
    d.productName!==title||d.orderMetadata?.product!==product||
    (d.productId!==undefined&&d.productId!==product)||
    d.orderMetadata.preview_id!==d.orderMerchantExternalId||
    !/^[0-9a-f-]{36}$/.test(d.orderMerchantExternalId)||
    ![d.orderId,d.paymentId,event.eventId].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x)))return null;
  return {preview:d.orderMerchantExternalId,order:d.orderId,payment:d.paymentId,event:event.eventId};
}
