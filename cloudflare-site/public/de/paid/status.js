'use strict';
const t={"receipt":"Prüfe deinen Waffo-Beleg","done":"Zahlung bestätigt","selection":"Deine Auswahl","delivery":"Nach der Dateiprüfung gehen die Links für Anruf, Video und Karte automatisch an die E-Mail-Adresse der erwachsenen Person, die bezahlt hat. Eine zusätzliche Prüfung kann den Versand verzögern. Schau auch im Spamordner nach.","refunded":"Erstattung erfasst","checkReceipt":"Einzelheiten findest du auf deinem Waffo-Beleg.","manual":"Die Zahlung erfordert eine Prüfung","pending":"Wir warten auf die Zahlungsbestätigung","duplicate":"Bewahre deinen Waffo-Beleg auf. Wenn du bereits bezahlt hast, zahle bitte nicht erneut."};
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
