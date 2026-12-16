'use strict'
const clipNames=giftNames,clipSeconds=10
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
giftNames.forEach(n=>$('stock').add(new Option(n,n)))
giftMessages.forEach(m=>$('moment').add(new Option(m.label,m.id)))
function refresh(){
  const k=active()
  $('confirmEve').hidden=k.moment!=='eve'
  $('voiceLabel').textContent=isCustom()?'REQUESTED SCRIPT · NOT RECORDED':'PLANNED VIDEO SCRIPT'
  $('voice').textContent=previewText(k)
  const clip=sampleFor(k)
  $('sample').hidden=$('hear').hidden=!clip
  $('noAudio').hidden=!!clip||isCustom()
  $('noAudio').textContent='No recording for this name yet. You can preview the letter.'
  $('ear').hidden=!clip||isCustom()
  $('heard').textContent=k.confirmed===true?'You confirmed how Santa says '+k.name+'.':'Check the pronunciation with sound on.'
  $('heroLabel').textContent=clip?'Play '+clip+'’s sample · '+clipSeconds+'s':''
  $('hear').textContent=clip?'Hear Santa say '+clip+' · '+clipSeconds+'s free':''
  $('trial').textContent=clip?'Try the call & letter free':'Preview the letter free'
  $('try').textContent=clip?'Try a free call & letter':'Try a free letter'
  $('trialHint').textContent=clip?clipSeconds+'-second opening for '+clip+'. The full scene isn’t in this clip. Your note appears only in the letter.':'Custom previews show the letter only. Your draft stays in this tab.'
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
  $('heading').textContent=isCustom()?'Your custom request':p==='family'?'Gift '+(i+1)+' of 2':'Make it theirs'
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
  $('totalLabel').textContent=plans[p][0]+' · Planned price'
  $('review').textContent=p==='family'&&!i?'Next child':isCustom()?'Review draft':'Review gift'
  refresh()
}
document.querySelectorAll('[data-plan]').forEach(b=>b.onclick=()=>select(b.dataset.plan))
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
$('panel').oncancel=e=>{e.preventDefault();closePanel()}
$('mini').onclick=$('zoom').onclick=()=>showLetter(active(),null)
function focusForm(){
  $('heading').scrollIntoView({block:'start'})
}
function report(msg){
  $('problem').textContent=msg
  $('problem').scrollIntoView({block:'center'})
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
    modal(isCustom()?'Your custom draft':plan==='family'?'Your family set':'Your gift preview')
    add($('body'),'p',plans[plan].join(' · ')+(plan==='family'?' · Save $1.99':'')+' · Planned price')
    add($('body'),'p','Orders are closed. You can print the letter now for free. No details have been submitted.')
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
    if(isCustom()){
      const more=add($('body'),'a','Ask about custom videos')
      more.href='#custom'
      more.onclick=()=>$('panel').close()
    }
    add($('body'),'button','Back to gift builder','cta closeSummary',closePanel)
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
  video.src='clips/'+name.toLowerCase()+'.mp4'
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
  demo={name:k.name,sample,content:model(k),trial}
  const f=document.createElement('iframe')
  f.title='Recorded sample for '+sample
  f.src='player.html'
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
$('sample').onclick=()=>{
  const k=active(),clip=sampleFor(k)
  if(!clip)return
  try{validate(k);playSample(k,clip)}
  catch{focusForm();report('Check your letter or play just the name using the button below the name.')}
}
$('picker').hidden=false
document.querySelector('.checkout').hidden=false
select('single')
if(['#picker','#personalize'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView()
