'use strict';
const t={"receipt":"Waffoの領収書をご確認ください","done":"お支払いを確認しました","selection":"お選びの内容","delivery":"ファイルの確認後、決済時に入力された保護者の方のメールアドレスに着信体験、動画、カードのリンクを自動送信します。追加確認に時間がかかる場合があります。迷惑メールフォルダもご確認ください。","refunded":"返金を受け付けました","checkReceipt":"詳しくはWaffoの領収書をご確認ください。","manual":"お支払いの確認が必要です","pending":"お支払いの確認を待っています","duplicate":"Waffoの領収書を保管してください。お支払い済みの場合は、再度支払わないでください。"};
const title=document.getElementById('title'),info=document.getElementById('status'),retry=document.getElementById('retry');
const suffix='-'+document.documentElement.lang.toUpperCase();
let order,attempt=0;
try{
 const id=new URLSearchParams(location.search).get('r');
 if(/^[a-f0-9]{32}$/.test(id)){
  const item=JSON.parse(sessionStorage.getItem('wpPending:'+id));
  if(Array.isArray(item?.codes)&&[1,2].includes(item.codes.length)&&item.codes.every(c=>/^WB-[1-7][1-6]-(?:ES|DE|JA)$/.test(c)&&c.endsWith(suffix))&&/^[a-f0-9]{64}$/.test(item.token))order={codes:item.codes,token:item.token}
 }
}catch{}
async function check(){
 retry.hidden=true;
 if(!order){title.textContent=t.receipt;return}
 try{
  const res=await fetch('/api/payment-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(order),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok)throw Error();
  const {state}=await res.json();
  if(state==='paid_review'){
   title.textContent=t.done;info.textContent=t.selection+' · '+order.codes.join(' + ')+' · '+t.delivery;return
  }
  if(state==='refunded'){title.textContent=t.refunded;info.textContent=t.checkReceipt;return}
  if(state==='check'){title.textContent=t.manual;info.textContent=t.duplicate;return}
  if(++attempt<8){setTimeout(check,4000);return}
 }catch{}
 title.textContent=t.pending;info.textContent=t.duplicate;retry.hidden=false
}
retry.onclick=()=>{attempt=0;check()};
check();
