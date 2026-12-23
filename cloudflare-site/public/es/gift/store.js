'use strict';
const $ = id => document.getElementById(id);
const S = wp.ui, text=wp.front, audio=wp.words, local=wp.locale, jp=local==='ja';
const N=wp.keys, M=wp.scenes, showName=n=>audio.names[N.indexOf(n)]||n;
const apply=(pattern,n)=>pattern.replace('@',()=>showName(n)), title=n=>apply(S.letter,n);
const makeKid=(name,moment)=>({name,moment,note:'',ok:false});
const kids=[makeKid('Mia','help'),makeKid('Avery','brave'),makeKid('','help')];
let plan='single', which=0, cue=null, demo=null, serial=0;
const hear=$('hear'), heard=$('heard'), listenHint=heard.textContent;
let cueTimer, frameTimer;
function active(){return kids[plan==='custom'?2:which]}
function stopCue(message=listenHint){
 clearTimeout(cueTimer);
 const previous=cue;cue=null;
 if(previous){previous.pause();previous.removeAttribute('src');previous.load()}
 hear.removeAttribute('aria-busy');hear.removeAttribute('aria-disabled');
 hear.removeAttribute('data-playing');hear.style.removeProperty('--played');
 hear.textContent=apply(S.hear,active().name);
 heard.removeAttribute('data-error');heard.textContent=message;
}
function showPlan(p,idx=0){
 stopCue();plan=p;which=idx;
 for(const button of document.querySelectorAll('[data-plan]'))button.setAttribute('aria-pressed',String(button.dataset.plan===p));
 $('tabs').hidden=p!=='family';
 for(let id of ['stock','stockLabel','missing','hearRow','nameHelp'])$(id).hidden=p==='custom';
 $('special').hidden=p!=='custom';
 const label={single:62,family:65,custom:69}[p];
 $('totalLabel').textContent=text[label]+(p==='custom'?'':' · '+S.one);
 $('price').textContent=text[label+1];
 $('review').textContent=p==='custom'?S.estimate:text[76];
 loadKid();
}
function loadKid(){
 const k=active();
 if(plan!=='custom')$('stock').value=k.name;
 $('first').setAttribute('aria-pressed',String(which===0));$('second').setAttribute('aria-pressed',String(which===1));
 $('moment').value=k.moment;$('note').value=k.note;$('eve').checked=k.ok;
 $('problem').textContent='';heard.textContent=listenHint;paint();
}
function splitLines(t,max=5){
 const ctx=document.createElement('canvas').getContext('2d');
 ctx.font=jp?'28px "Yu Gothic",sans-serif':'28px Georgia,serif';
 let out=[],current='',space=jp?'':' ',limit=565;
 function arrange(){
  out=[];current='';
  for(const word of (jp?Array.from(t):t.trim().split(/\s+/))){
   let next=current?current+space+word:word;
   if(current && ctx.measureText(next).width>limit && !/^[、。，！？。！？,.!?:]/.test(word)){out.push(current);current=word}
   else current=next;
   if(ctx.measureText(current).width>1.16*limit){
    let fit='';for(const c of current){if(ctx.measureText(fit+c).width>limit){out.push(fit);fit=c}else fit+=c}
    current=fit
   }
  }
  if(current)out.push(current);
 }
 do{arrange();limit*=1.1}while(out.length>max);
 return out
}
function story(k){return audio.stories[M.indexOf(k.moment)].join(jp?'':' ')}
function write(k){
 const heart=k.note.trim()?S.personal+(jp?'':' ')+k.note.trim():story(k);
 return {name:k.name||S.your,lines:splitLines(heart),closing:S.ending}
}
function paper(node,k){
 node.innerHTML=letter(write(k));
 const svg=node.querySelector('svg'),id='woods'+(++serial);
 svg.setAttribute('role','img');svg.setAttribute('aria-label',title(k.name||S.your));
 svg.querySelector('clipPath').id=id;svg.querySelector('[clip-path]').setAttribute('clip-path','url(#'+id+')');
 fit(svg)
}
function fit(svg){
 for(const line of svg.querySelectorAll('text')){
  const w=line.getComputedTextLength();
  if(w>585)line.setAttribute('font-size',Math.floor(Number(line.getAttribute('font-size'))*585/w))
 }
}
function paint(){
 const k=active();$('confirmEve').hidden=k.moment!=='eve'||plan==='custom';
 $('voice').textContent=plan==='custom'?S.custom:story(k);
 if(!cue)hear.textContent=apply(S.hear,k.name);
 $('trial').textContent=plan==='custom'?S.trialLetter:text[56];
 $('trialHint').textContent=plan==='custom'?S.custom:(wp.full[k.name]===k.moment?'Elige cuándo sonará la llamada. '+S.full+' y carta gratis.':S.trial);
 $('problem').textContent='';paper($('mini'),k)
}
function change(){
 stopCue();let k=active();k.name=plan==='custom'?$('personal').value.trim():$('stock').value;
 k.moment=$('moment').value;k.ok=false;k.note='';loadKid()
}
$('stock').onchange=$('moment').onchange=change;
$('personal').oninput=change;
$('note').oninput=()=>{active().note=$('note').value;paint()};
$('eve').onchange=()=>{active().ok=$('eve').checked;$('problem').textContent=''};
$('first').onclick=()=>showPlan('family',0);$('second').onclick=()=>showPlan('family',1);
for(const button of document.querySelectorAll('button[data-plan]'))button.onclick=()=>{
 showPlan(button.dataset.plan);
 if(plan!=='single')$('personalize').scrollIntoView({block:'start'})
};
$('missing').onclick=()=>{const n=active().name;showPlan('custom');if(!$('personal').value&&n&&n!=='Mia'&&n!=='Avery'){$('personal').placeholder=showName(n)}$('personal').focus()};
hear.onclick=()=>{
 // Ignore a second tap while the first play request is still pending.
 if(cue){if(!hear.hasAttribute('aria-busy'))stopCue();return}
 const k=active();if(!N.includes(k.name)||plan==='custom')return;
 const name=k.name, el=new Audio('gift/clips/'+name.toLowerCase()+'.m4a');
 cue=el;
 let counted=false;
 function failed(){
  if(cue!==el)return;
  stopCue('No se pudo reproducir el saludo. Toca de nuevo para reintentarlo.');
  heard.setAttribute('data-error','');
 }
 function loading(){
  if(cue!==el||hear.hasAttribute('aria-busy'))return;
  hear.setAttribute('aria-busy','true');hear.setAttribute('aria-disabled','true');
  hear.removeAttribute('data-playing');hear.textContent='Cargando el saludo…';
  heard.removeAttribute('data-error');heard.textContent='Preparando el audio para '+showName(name)+'…';
  cueTimer=setTimeout(failed,12000);
 }
 el.onwaiting=loading;
 el.onplaying=()=>{
  if(cue!==el)return;
  clearTimeout(cueTimer);
  hear.removeAttribute('aria-busy');hear.removeAttribute('aria-disabled');
  hear.setAttribute('data-playing','');hear.textContent=S.stop;
  heard.textContent=apply(S.greet,name)+' · 10 s';
  if(!counted){counted=true;window.wpTrack?.('name_preview_played')}
 };
 el.ontimeupdate=()=>{
  if(cue===el&&el.duration)hear.style.setProperty('--played',100*el.currentTime/el.duration+'%')
 };
 el.onended=()=>{if(cue===el)stopCue('Puedes volver a escuchar el saludo.')};
 el.onerror=failed;
 loading();el.play().catch(failed)
};
function add(tag,content,cls='',cb=null,parent=$('body')){
 let a=document.createElement(tag);a.className=cls;if(content)a.textContent=content;
 if(cb)a.onclick=cb;parent.append(a);return a
}
function openPanel(label){
 stopCue();$('body').replaceChildren();add('h2',label).id='title';
 if(!$('panel').open)$('panel').showModal();$('panel').scrollTop=0
}
$('close').onclick=()=>$('panel').close();
$('panel').onclose=()=>{$('body').replaceChildren()};
function showLetter(k,back=null){
 openPanel(title(k.name||S.your));const proof=add('div');proof.id='proof';paper(proof,k);
 add('button',S.print,'cta',()=>window.print());if(back)add('button',S.back,'link',back)
}
$('mini').onclick=$('zoom').onclick=()=>showLetter(active());
function good(k){
 if(plan==='custom'&&!k.name){$('problem').textContent=S.draft;$('personal').focus();return false}
 if(plan!=='custom'&&k.moment==='eve'&&!k.ok){$('problem').textContent=S.eve;$('eve').focus();return false}
 return true
}
function review(){
 if(plan==='family'&&kids[0].name===kids[1].name){showPlan(plan,1);$('problem').textContent=S.pair;$('stock').focus();return}
 const list=plan==='family'?kids.slice(0,2):[active()];
 for(const [ix,k] of list.entries()){
  if(plan==='family'&&k.moment==='eve'&&!k.ok)showPlan('family',ix);
  if(!good(k))return
 }
 openPanel(S.review);add('p',$('totalLabel').textContent+' · '+$('price').textContent,'summary-price');
 for(const k of list){
  const row=add('div','','row reviewline');
  add('strong',apply(S.del,k.name),'',null,row);
  add('p',audio.themes[M.indexOf(k.moment)],'',null,row);
  if(plan!=='custom')add('small',story(k),'',null,row);
  if(k.note)add('p',S.note+' · '+k.note,'',null,row);
  add('button',S.open,'link',()=>showLetter(k,review),row)
 }
 add('p',plan==='custom'?S.send:S.explain);
 offer(list);add('button',S.back,'link',()=>$('panel').close())
}
$('review').onclick=review;
function theater(k){
 if($('theater').open)return;
 stopCue();demo={name:k.name,sample:k.name,moment:k.moment,content:write(k),trial:true};
 const frame=document.createElement('iframe');frame.title=S.dial;frame.src='gift/player?v=20261223-1';frame.allow='autoplay; fullscreen';
 $('preparing').textContent='Preparando la llamada…';$('preparing').hidden=false;
 frameTimer=setTimeout(()=>{$('preparing').textContent='La llamada tarda en cargar. Cierra esta ventana y vuelve a intentarlo.'},12000);
 $('theater').append(frame);$('theater').showModal()
}
$('trial').onclick=()=>{if(!good(active()))return;plan==='custom'?showLetter(active()):theater(active())};
function clearPlayer(){
 clearTimeout(frameTimer);$('preparing').hidden=true;
 $('theater').querySelector('iframe')?.remove();demo=null
}
function closePlayer(){$('theater').close();clearPlayer()}
$('exit').onclick=closePlayer;
$('theater').onclose=()=>{if(!$('theater').open)clearPlayer()};
window.addEventListener('message',e=>{
 const f=$('theater').querySelector('iframe');if(!f||e.source!==f.contentWindow||e.origin!==location.origin)return;
 if(e.data==='played'||e.data==='answered'){
  window.wpTrack?.('name_preview_played',e.data==='answered'?'call':'sample');return
 }
 if(e.data==='ready'){
  clearTimeout(frameTimer);$('preparing').hidden=true;
  e.source.postMessage({type:'proof',...demo},location.origin)
 }
 else if(e.data==='close-sample'||e.data==='continue-gift'){closePlayer();if(e.data==='continue-gift')$('build').scrollIntoView({block:'start'})}
});
function watch(n){
 const id=n.toLowerCase();openPanel(apply(S.greet,n));
 const video=add('video','','whole');video.playsInline=true;video.controls=true;video.poster='watch/'+id+'/poster.jpg';video.src='gift/samples/'+id+'-'+wp.full[n]+'.mp4';video.setAttribute('aria-label',apply(S.full,n));
 video.addEventListener('playing',()=>window.wpTrack?.('name_preview_played','sample'),{once:true});attachCues(video,'full-'+id);video.play().catch(()=>{});
 add('p',S.language);const a=add('a',wp.go[id],'link');a.href='watch/'+id+'/'
}
$('sample').onclick=()=>watch('Mia');$('averySample').onclick=()=>watch('Avery');
$('averySample').hidden=false;$('sample').hidden=false;$('picker').hidden=false;
document.querySelector('.checkout').hidden=false;
// Recipient is the adult purchaser. Only catalog codes go to the payment provider.
const payCopy=wp.pay;
function catalogCode(k){
 const n=N.indexOf(k.name)+1, s=M.indexOf(k.moment)+1;
 if(!n||!s||!['es','de','ja'].includes(local))throw new Error('Unknown catalog selection');
 return 'WB-'+n+s+'-'+local.toUpperCase()
}
function inquiry(codes){
 const choice=codes?codes.join(' + '):'Custom '+local.toUpperCase();
 const subject='Wonderpost · '+choice;
 const body=(codes?payCopy.ref+'\r\n'+choice:payCopy.sample);
 return 'mailto:support@trywonderpost.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)
}
function offer(list){
 const box=add('div','','orderRequest'),C=payCopy;
 const row=(tag,label,cls='')=>add(tag,label,cls,null,box);
 if(plan==='custom'){
  row('p',S.email);
  const ask=row('a',C.custom,'cta');
  ask.href=inquiry(null);ask.id='orderEmail';
  row('p','support@trywonderpost.com','hint');
  return
 }
 const codes=list.map(catalogCode),code=codes.join(' + '),price=text[plan==='single'?63:66];
 row('strong',C.selection+' · '+code).id='choiceCode';
 row('p',C.voice+' · '+C[plan],'selected-language');
 row('p',C.check);
 row('p',C.fulfill);
 row('p',C.note,'hint');
 const submit=row('button',C.pay.replace('{price}',price),'cta');
 submit.type='button';
 const status=row('small',C.tax,'hint');
 status.setAttribute('role','status');
 let busy=false;
 submit.onclick=async()=>{
  if(busy)return;
  busy=submit.disabled=true;
  status.textContent=C.opening;
  const key='wpCheckout:'+code;
  try{
   let order=JSON.parse(sessionStorage.getItem(key)||'null');
   if(!order||!Number.isFinite(order.until)||order.until<Date.now()||!/^[a-f0-9]{64}$/.test(order.token)||order.codes?.join(',')!==codes.join(',')){
    order={codes,token:Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''),until:Date.now()+1750000};
    sessionStorage.setItem(key,JSON.stringify(order))
   }
   const res=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({codes,token:order.token,visit:window.wpVisit}),referrerPolicy:'no-referrer',credentials:'omit'});
   if(res.status===409){status.textContent=C.closed;return}
   if(!res.ok)throw Error();
   const result=await res.json(),destination=new URL(result.url);
   if(!['https://pancake.waffo.ai','https://checkout.waffo.ai'].includes(destination.origin)||destination.password||destination.username||destination.searchParams.has('test')||!/^[a-f0-9]{32}$/.test(result.returnId))throw Error();
   sessionStorage.setItem('wpPending:'+result.returnId,JSON.stringify({codes,token:order.token}));
   if(!submit.isConnected||!$('panel').open)return;
   location.assign(destination.href)
  }catch{
   busy=submit.disabled=false;
   status.textContent=C.failed
  }
 };
 const help=row('a',C.help,'link');
 help.id='orderEmail';help.href=inquiry(codes);
 const terms=row('div','','orderLinks');
 for(const section of ['terms','privacy','refunds']){
  const a=add('a',C[section],'',null,terms);
  a.href='/'+local+'/'+section+'/';a.target='_blank';a.rel='noopener noreferrer'
 }
}
document.querySelectorAll('[data-inquire]').forEach(a=>{a.href=inquiry(null);a.removeAttribute('role')});
document.addEventListener('click',e=>{
 if(e.target.closest('#orderEmail,#custom a.btn'))window.wpTrack?.('order_inquiry_started')
});
try{
 const saved=JSON.parse(sessionStorage.getItem('wpChoice'));
 sessionStorage.removeItem('wpChoice');
 if(saved && saved.until>Date.now() && saved.entry===new URLSearchParams(location.search).get('via') && Number.isInteger(saved.index) && N[saved.index]){
  const n=N[saved.index];kids[0]=makeKid(n,wp.full[n]||'help');
  if(n==='Avery')kids[1]=makeKid('Mia','help')
 }
}catch{}
showPlan('single');
if(['#picker','#personalize','#build'].includes(location.hash))$(location.hash.slice(1))?.scrollIntoView();
window.addEventListener('pagehide',()=>stopCue());
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cue)stopCue()});
window.addEventListener('pageshow',e=>{if(e.persisted&&$('panel').open&&$('choiceCode'))review()});
document.querySelectorAll('.wp-langs a').forEach(a=>a.addEventListener('click',e=>{if((kids.some(k=>k.note.trim())||['personal','pronunciation','script'].some(id=>$(id)?.value.trim()))&&!window.confirm("Al cambiar de idioma se borrará el borrador que no hayas guardado."))e.preventDefault()}));
