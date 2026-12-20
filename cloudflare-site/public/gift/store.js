'use strict'
// Preserve the original home page bookmarks and published certificate links.
function resolveHomeBookmark(){
  if(location.hash==='#certificate')location.replace('/nice-list-certificate/'+location.search)
  if(location.hash==='#faq')location.replace('#questions')
}
resolveHomeBookmark()
window.addEventListener('hashchange',resolveHomeBookmark)
const clipNames=giftNames
const fullSamples=[
  {name:'Mia',moment:'help',src:'/gift/samples/mia-help.mp4',caption:'Helping at home'},
  {name:'Avery',moment:'brave',src:'/gift/samples/avery-brave.mp4',caption:'Trying something new'}
]
const fullFor=k=>fullSamples.find(f=>f.name===k.name&&f.moment===k.moment)
const $=id=>document.getElementById(id)
const plans={single:['One child','$4.99'],family:['Family set','$7.99'],custom:['Custom request','From $9.99']}
const kid=(name,moment)=>({name,moment,note:'',script:'',christmasEve:false})
let plan='single',index=0,kids=[kid('Mia','help'),kid('Avery','brave')],custom=kid('','help')
const active=()=>plan==='custom'?custom:kids[index]
const orders=()=>plan==='family'?kids:[active()]
const scene=k=>giftMessages.find(m=>m.id===k.moment)
const isCustom=()=>plan==='custom'
const model=k=>isCustom()?composeCustom(k):compose(k)
const quote=k=>k.script.trim()||scene(k).line
const previewText=k=>isCustom()?quote(k):'“Ho ho ho! Hello, '+k.name+'! It’s Santa. The elves are wrapping presents, and I’ve got a special message just for you! '+quote(k)+'”'
function validate(k){
  if(k.pronunciation&&!/^[a-zA-ZÀ-ÖØ-öø-ÿ '-]{1,40}$/u.test(k.pronunciation))
    throw Error('Use letters, spaces or hyphens for the pronunciation.')
  if(k.script.trim()&&(/[@<>]|https?:|www\.|\d{3}/i.test(k.script)||k.script.length>140))
    throw Error('Use a short script with no contact details or links.')
  return model(k)
}
let artworkId=0
function artwork(k){
  const content=model(k)
  const node=document.createElement('div')
  node.innerHTML=letter(content)
  const svg=node.firstElementChild
  const woods='woods-'+(++artworkId)
  svg.querySelector('clipPath').id=woods
  svg.querySelector('[clip-path]').setAttribute('clip-path','url(#'+woods+')')
  svg.setAttribute('aria-label','Santa’s letter to '+k.name)
  return svg
}
function fit(svg){
  for(const t of svg.querySelectorAll('text')){
    const width=t.getComputedTextLength()
    if(width>590)t.setAttribute('font-size',Math.floor(+t.getAttribute('font-size')*590/width))
  }
}
if (!$('stock').options.length) giftNames.forEach(n=>$('stock').add(new Option(n,n)))
if (!$('moment').options.length) giftMessages.forEach(m=>$('moment').add(new Option(m.label,m.id)))
function refresh(){
  const k=active()
  $('confirmEve').hidden=k.moment!=='eve'
  $('voiceLabel').textContent=isCustom()?'REQUESTED SCRIPT · NOT RECORDED':'VIDEO SCRIPT'
  $('voice').textContent=previewText(k)
  const clip=sampleFor(k)
  $('sample').hidden=false
  $('hear').hidden=!clip
  $('noAudio').hidden=!!clip||isCustom()
  $('noAudio').textContent='No recording for this name yet. You can preview the letter.'
  $('ear').hidden=!clip||isCustom()
  $('heard').textContent=k.confirmed===true?'You confirmed how Santa says '+k.name+'.':'Check the pronunciation with sound on.'
  $('hear').textContent=clip?'Check how Santa says '+clip+' · 10s':''
  const full=clip&&fullFor(k)
  $('trial').textContent=full?'Play full call & letter · 35s':clip?'Try the name preview · 10s':'Preview the letter free'
  $('try').textContent=clip?'Try a free call & letter':'Try a free letter'
  $('trialHint').textContent=full?'Full sample for '+clip+'. Your note appears only in the letter.':clip?'A short name check for '+clip+'. Watch a full 35-second example for Mia or Avery above.':'Custom previews show the letter only. Your draft stays in this tab.'
  $('problem').textContent=''
  $('mini').replaceChildren()
  try{
    validate(k)
    const svg=artwork(k)
    $('mini').append(svg)
    fit(svg)
    $('trial').disabled=$('mini').disabled=$('zoom').disabled=false
  }catch(e){
    $('problem').textContent=e.message
    $('mini').textContent=e.message
    $('trial').disabled=$('mini').disabled=$('zoom').disabled=true
  }
}
function select(p,i=0){
  plan=p;index=i
  const k=active()
  document.querySelectorAll('[data-plan]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.plan===p))
  $('tabs').hidden=p!=='family'
  $('first').setAttribute('aria-pressed',i===0)
  $('second').setAttribute('aria-pressed',i===1)
  $('stock').hidden=$('stockLabel').hidden=$('missing').hidden=isCustom()
  $('special').hidden=!isCustom()
  $('heading').textContent=isCustom()?'Your custom request':p==='family'?'Gift '+(i+1)+' of 2':'Make a call for your child'
  $('stock').value=k.name
  $('personal').value=custom.name
  $('pronunciation').value=custom.pronunciation||''
  $('script').value=k.script
  $('note').value=k.note
  $('note').placeholder=(k.name||'Sophia')+' helped set the table.'
  $('moment').value=k.moment
  $('sceneLabel').textContent=isCustom()?'Letter theme & default script':'Santa’s message'
  $('eve').checked=k.christmasEve
  $('price').textContent=plans[p][1]
  $('totalLabel').textContent=plans[p][0]+(p==='custom'?' · By quote':' · One-time price')
  $('review').textContent=p==='family'&&!i?'Next child':isCustom()?'Review draft':'Review gift'
  refresh()
}
document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>{
  if(plan===b.dataset.plan)return
  select(b.dataset.plan)
  if(plan!=='single')focusForm()
})
$('first').onclick=()=>select('family',0)
$('second').onclick=()=>select('family',1)
$('missing').onclick=()=>{select('custom');$('personal').focus()}
function requestSound(k){
  custom={...kid(k.name,k.moment),note:k.note,christmasEve:k.christmasEve,pronunciation:''}
  if($('panel').open)$('panel').close()
  select('custom')
  $('pronunciation').focus()
}
$('soundWrong').onclick=()=>requestSound(active())
$('stock').onchange=()=>{
  const k=active()
  kids[index]=kid($('stock').value,k.moment)
  select(plan,index)
}
$('moment').onchange=()=>{
  const k=active()
  k.moment=$('moment').value
  k.christmasEve=false
  k.note=''
  select(plan,index)
}
for(const [id,key] of [['personal','name'],['pronunciation','pronunciation'],['script','script'],['note','note']]){
  $(id).oninput=()=>{
    if(id==='personal'){
      custom.note=custom.script=$('script').value=$('note').value=''
      custom.pronunciation=$('pronunciation').value=''
      $('note').placeholder=($('personal').value||'Sophia')+' helped set the table.'
    }
    active()[key]=$(id).value
    refresh()
  }
}
$('eve').onchange=()=>{active().christmasEve=$('eve').checked;refresh()}
function add(parent,tag,text,cls='',onClick){
  const n=document.createElement(tag)
  n.className=cls;n.textContent=text
  if(onClick)n.onclick=onClick
  parent.append(n)
  return n
}
function modal(title){
  $('body').replaceChildren()
  add($('body'),'h2',title).id='title'
  if(!$('panel').open)$('panel').showModal()
  $('panel').scrollTop=0
}
let back=null
function showLetter(k,previous){
  back=previous
  modal('A letter for '+k.name)
  const proof=add($('body'),'div','')
  proof.id='proof'
  const svg=artwork(k)
  proof.append(svg);fit(svg)
  add($('body'),'button','Print or save as PDF','cta',()=>window.print())
  add($('body'),'button','Back','link',closePanel)
}
function closePanel(){
  const fn=back;back=null
  if(fn)fn()
  else $('panel').close()
}
$('close').onclick=closePanel
window.addEventListener('pageshow',event=>{
  if(event.persisted&&$('payNow')?.disabled){
    $('panel').close()
    report('Returning from checkout? Check your Waffo receipt before starting another payment.')
  }
})
$('panel').oncancel=e=>{e.preventDefault();closePanel()}
$('mini').onclick=$('zoom').onclick=()=>showLetter(active(),null)
function focusForm(){
  $('heading').scrollIntoView({block:'start'})
}
function report(msg){
  $('problem').textContent=msg
  $('problem').scrollIntoView({block:'center'})
}
// These catalog codes are also used by fulfillment/gift_pick.py. Never put free text in an order URL.
const nameCodes={Mia:1,Avery:2,Oliver:3,Emma:4,Noah:5,Olivia:6,Liam:7}
const sceneCodes={help:1,tidy:2,brave:3,effort:4,eve:5,turns:6}
function catalogCode(k){
  const name=nameCodes[k.name],message=sceneCodes[k.moment]
  if(!Number.isInteger(name)||!Number.isInteger(message))return
  return 'WB-'+name+message
}
function orderRequest(list){
  const codes=list.map(catalogCode)
  if(codes.some(c=>!c)||codes.length!==(plan==='single'?1:2))return
  const code=codes.join(' + ')
  const address='support@trywonderpost.com'
  const subject='Wonderpost gift '+code
  const body='Hello Wonderpost,\r\n\r\nI would like the '+plans[plan][0]+' gift ('+plans[plan][1]+' USD), selection '+code+'. Please confirm the selection, delivery time and payment link.\r\n\r\nThank you!'
  const box=add($('body'),'div','','orderRequest')
  add(box,'strong','Your selection · '+code).id='choiceCode'
  add(box,'p','Use an adult’s email at checkout. After verification, we automatically email a private call link per child and downloads for '+(plan==='single'?'one 35-second video and one PDF card':'two 35-second videos and two PDF cards')+'. Some orders need extra checks. Need it by a specific time? Ask us first.')
  const submit=add(box,'button','Pay '+plans[plan][1]+' with Waffo','cta')
  submit.id='payNow'
  submit.type='button'
  const status=add(box,'small','One-time payment in USD. Any applicable tax is shown at checkout.','hint')
  status.setAttribute('role','status')
  let busy=false
  submit.onclick=async()=>{
    if(busy)return
    busy=submit.disabled=true
    status.textContent='Opening secure checkout…'
    const key='wpCheckout:'+code
    try{
      let order=JSON.parse(sessionStorage.getItem(key)||'null')
      if(!order||order.until<Date.now()||order.codes.join(',')!==codes.join(',')){
        order={codes,token:Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join(''),until:Date.now()+1750000}
        sessionStorage.setItem(key,JSON.stringify(order))
      }
      const res=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({codes,token:order.token,visit:window.wpVisit}),referrerPolicy:'no-referrer',credentials:'omit'})
      if(res.status===409){status.textContent='This checkout is closed or already paid. Check your Waffo receipt before trying again.';return}
      if(!res.ok)throw Error()
      const result=await res.json()
      if(!['https://pancake.waffo.ai','https://checkout.waffo.ai'].includes(new URL(result.url).origin))throw Error()
      sessionStorage.setItem('wpPending:'+result.returnId,JSON.stringify({codes,token:order.token}))
      if(!submit.isConnected||!$('panel').open)return
      location.assign(result.url)
    }catch{
      busy=submit.disabled=false
      status.textContent='Checkout could not open. If you already paid, do not pay again. Otherwise retry or email us with your selection.'
    }
  }
  const link=add(box,'a','Ask about timing or request help by email','link')
  link.id='orderEmail'
  link.href='mailto:'+address+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)
  add(box,'p','Your personal note stays in the free letter. It won’t be added to the video or card.','hint')
  const terms=add(box,'div','','orderLinks')
  for(const [label,href] of [['Terms','/terms/'],['Privacy','/privacy/'],['Refunds','/refunds/']]){
    const a=add(terms,'a',label)
    a.href=href;a.target='_blank';a.rel='noopener noreferrer'
  }
}
$('review').onclick=()=>{
  const list=orders()
  for(const [i,k] of list.entries()){
    try{validate(k)}catch(e){select(plan,i);report(e.message);return}
    if(plan==='family'&&index===0){select(plan,1);focusForm();return}
  }
  if(plan==='family'&&kids[0].name===kids[1].name){report('Choose a different name for the second gift.');return}
  function summary(){
    back=null
    modal(isCustom()?'Your custom draft':plan==='family'?'Your family set':'Review your gift')
    add($('body'),'p',plans[plan].join(' · ')+(isCustom()?' · By quote':' USD once'))
    if(!isCustom())add($('body'),'p','Check the names and stories before paying. Your selection codes will be sent to Waffo when you open checkout.')
    else add($('body'),'p','No details have been submitted. Ask about a new name or a short message. We’ll confirm feasibility, price and timing before payment. Your draft stays here.')
    list.forEach((k,i)=>{
      const row=add($('body'),'article','')
      add(row,'h3',k.name+' · '+scene(k).label)
      add(row,'p',previewText(k))
      if(k.note.trim())add(row,'p','In the letter only — '+k.note)
      if(k.pronunciation)add(row,'p','Please say it like “'+k.pronunciation+'”.')
      if(!isCustom())add(row,'small',k.confirmed?'Pronunciation confirmed.':'Pronunciation not checked yet.')
      add(row,'button','Read letter','link',()=>showLetter(k,summary))
      add(row,'button','Edit','link',()=>{$('panel').close();select(plan,i);focusForm()})
    })
    if(!isCustom())orderRequest(list)
    if(isCustom()){
      const more=add($('body'),'a','Ask about custom videos','cta')
      more.href='#custom'
      more.onclick=()=>$('panel').close()
    }
    add($('body'),'button','Back to gift builder','link closeSummary',closePanel)
  }
  summary()
}
const sampleFor=k=>k===custom||k.pronunciation?undefined:clipNames.find(name=>name===k.name)
$('hear').onclick=()=>{
  const k=active(),name=sampleFor(k)
  if(!name)return
  modal('Hear Santa say '+name)
  const video=add($('body'),'video','')
  video.setAttribute('playsinline','')
  video.controls=true
  video.addEventListener('playing',()=>window.wpTrack?.('name_preview_played'),{once:true})
  video.src='/gift/clips/'+name.toLowerCase()+'.mp4'
  const ok=add($('body'),'button','Yes, that sounds right','cta',()=>{
    if(k!==active()||sampleFor(k)!==name||video.error||ok.disabled)return
    k.confirmed=true
    $('panel').close()
    refresh()
  })
  ok.id='confirmSound'
  ok.disabled=true
  const hint=add($('body'),'p','Play the clip with sound on, then confirm the name.','hint')
  hint.id='listenHelp'
  ok.setAttribute('aria-describedby',hint.id)
  video.ontimeupdate=()=>{
    if(!video.error&&video.played.length&&video.played.start(0)<.25&&video.played.end(0)>=1.5&&!video.muted&&video.volume>0)
      ok.disabled=false
  }
  video.onerror=()=>{ok.disabled=true;hint.textContent='This clip is unavailable. Please try again later.'}
  add($('body'),'button','It sounds different · Try custom','link',()=>requestSound(k)).id='wrongSound'
  video.play().catch(()=>{})
  add($('body'),'button','Back to gift','cta',closePanel)
}
$('panel').addEventListener('close',()=>{
  const video=$('body').querySelector('video')
  if(video){video.pause();video.remove()}
})
let demo
$('trial').onclick=()=>{
  const clip=sampleFor(active())
  if(clip)playSample(active(),clip,true)
  else showLetter(active(),null)
}
function playSample(k,sample,trial=false){
  if(!sample||sample!==sampleFor(k))return
  demo={name:k.name,sample,moment:k.moment,content:model(k),trial}
  const f=document.createElement('iframe')
  f.title='Recorded sample for '+sample
  f.src='/gift/player.html?v=20261216b'
  f.addEventListener('load',()=>{
    const movie=f.contentDocument?.getElementById('movie')
    movie?.addEventListener('playing',()=>{
      if(movie.currentSrc.includes('/clips/'))window.wpTrack?.('name_preview_played')
    },{once:true})
  })
  $('theater').append(f)
  $('theater').showModal()
}
window.addEventListener('message',e=>{
  const frame=$('theater').querySelector('iframe')
  if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return
  if(e.data==='ready')e.source.postMessage({type:'proof',...demo},location.origin)
  else if(e.data==='continue-gift'&&demo?.trial){
    $('theater').close()
    $('review').scrollIntoView({block:'center'})
    $('review').focus({preventScroll:true})
  }
  else if(e.data==='close-sample')$('theater').close()
})
$('theater').onclose=()=>{$('theater').querySelector('iframe')?.remove();demo=null}
$('exit').onclick=()=>$('theater').close()
function watchFull(index){
  back=null
  const demo=fullSamples[index]
  modal(demo.name+' · '+demo.caption)
  const video=add($('body'),'video','')
  video.controls=true
  video.playsInline=true
  video.src=demo.src
  video.setAttribute('aria-label',demo.name+'’s full 35-second video')
  video.onerror=()=>add($('body'),'p','We couldn’t load the sample. Please close this window and try again.')
  add($('body'),'button','Watch '+fullSamples[1-index].name+'’s full video · 35s','cta',()=>{
    video.pause()
    watchFull(1-index)
  }).id='swapSample'
  add($('body'),'button','Back to the preview','link',closePanel)
  video.play().catch(()=>{})
}
$('sample').onclick=()=>watchFull(0)
$('averySample').hidden=false
$('averySample').onclick=()=>watchFull(1)
$('picker').hidden=false
document.querySelector('.checkout').hidden=false
document.addEventListener('click',e=>{
  if(e.target.closest('#orderEmail,#custom a.btn'))window.wpTrack?.('order_inquiry_started')
})
try{
  const saved=JSON.parse(sessionStorage.getItem('wpChoice'))
  sessionStorage.removeItem('wpChoice')
  if(saved && saved.until>Date.now() && saved.entry===new URLSearchParams(location.search).get('via') &&
    Number.isInteger(saved.index) && giftNames[saved.index]){
    const name=giftNames[saved.index]
    kids[0]=kid(name,name==='Avery'?'brave':'help')
    if(name==='Avery')kids[1]=kid('Mia','help')
  }
}catch{}
select('single')
if(['#picker','#personalize','#build'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView()
