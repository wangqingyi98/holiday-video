const giftNames=wp.keys;
'use strict'
const $=id=>document.getElementById(id)
const movie=$('movie')
const sections=document.querySelectorAll('main>section')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let delay=10, countdown, ringTimer, timeout, audio, previewOnly=false

function stopRinging(){
  clearInterval(countdown)
  clearInterval(ringTimer)
  clearTimeout(timeout)
  if(audio){audio.close().catch(()=>{});audio=null}
}
function page(id){
  if(id!=='ring' && id!=='wait')stopRinging()
  if(id!=='call')movie.pause()
  sections.forEach(s=>{s.hidden=s.id!==id})
  const section=$(id)
  section.scrollTop=0
  section.tabIndex=-1
  section.focus({preventScroll:true})
}

function bell(){
  if(!audio)return
  const now=audio.currentTime
  for(const [i,frequency] of [784,988,1175,988].entries()){
    const note=audio.createOscillator(), gain=audio.createGain(), start=now+i*.17
    note.frequency.value=frequency
    note.connect(gain)
    gain.connect(audio.destination)
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(.085,start+.015)
    gain.gain.exponentialRampToValueAtTime(.0001,start+.46)
    note.start(start)
    note.stop(start+.5)
  }
}
const choices=document.querySelectorAll('[data-s]')
choices.forEach(b=>b.onclick=()=>{
  delay=Number(b.dataset.s)
  choices.forEach(c=>c.setAttribute('aria-pressed',c===b))
  $('start').textContent=delay?'Simular llamada en '+delay+' s':'Simular llamada ahora'
})
$('start').onclick=()=>{
  stopRinging()
  try{
    audio=new AudioContext()
    audio.resume().catch(()=>{})
  }catch{/* Ring silently on devices without Web Audio. */}
  const deadline=Date.now()+delay*1000
  function tick(){
    const n=Math.ceil((deadline-Date.now())/1000)
    if(n>0){$('count').textContent=n;return}
    clearInterval(countdown)
    page('ring')
    bell()
    ringTimer=setInterval(bell,2600)
    timeout=setTimeout(()=>page('home'),45000)
  }
  page('wait')
  countdown=setInterval(tick,150)
  tick()
}
document.querySelectorAll('.back').forEach(b=>b.onclick=()=>page('home'))
function resume(){
  if(movie.error)movie.load()
  $('resume').textContent="Toca para reproducir"
  $('resume').hidden=true
  movie.play().catch(()=>{$('resume').hidden=false})
}
function play(preview){
  previewOnly=preview
  page('call')
  movie.currentTime=0
  $('clock').textContent='Papá Noel　00:00'
  resume()
}
$('preview').onclick=()=>play(true)
$('answer').onclick=$('again').onclick=()=>play(false)
$('resume').onclick=resume
movie.onerror=()=>{
  $('resume').textContent='No se pudo reproducir el vídeo.'
  $('resume').hidden=false
}
movie.onplaying=()=>$('resume').hidden=true
movie.onpause=()=>{if(!movie.ended)$('resume').hidden=false}
movie.ontimeupdate=()=>$('clock').textContent='Papá Noel　00:'+String(Math.floor(movie.currentTime)).padStart(2,'0')
$('hang').onclick=movie.onended=()=>page(previewOnly?'home':'end')
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  if(!$('call').hidden)movie.pause()
  if(!$('wait').hidden||!$('ring').hidden)page('home')
})
window.addEventListener('pagehide',stopRinging)
function exit(message='close-sample'){
  stopRinging()
  movie.pause()
  parent.postMessage(message,location.origin)
}
$('inbox').onclick=()=>exit()
document.addEventListener('keydown',e=>{if(e.key==='Escape')exit()})
$('gift').onclick=()=>{
  const gift=$('gift')
  gift.disabled=true
  gift.classList.add('open')
  setTimeout(()=>{
    gift.classList.remove('open')
    gift.disabled=false
    if($('end').hidden)return
    page('giftpage')
    for(const line of $('letter').querySelectorAll('text')){
      const width=line.getComputedTextLength()
      if(width>590)line.setAttribute('font-size',Math.floor(Number(line.getAttribute('font-size'))*590/width))
    }
  },motion.matches?0:460)
}
$('closeCard').onclick=()=>page('end')

function setup(event){
  if(event.source!==parent || event.origin!==location.origin || event.data?.type!=='proof')return
  const {name,sample,content,trial}=event.data
  if(!giftNames.includes(name) || name!==sample || content?.name!==name ||
    !Array.isArray(content.lines) || content.lines.length>5 ||
    ![...content.lines,content.closing].every(s=>typeof s==='string'&&s.length<=120))return
  window.removeEventListener('message',setup)

  const nick=wp.words.names[wp.keys.indexOf(name)];
  // Generate the artwork locally from escaped text, never from incoming SVG or a supplied URL.
  $('letter').innerHTML=letter({name,lines:content.lines,closing:content.closing})
  $('letter').querySelector('svg').setAttribute('aria-label',wp.ui.letter.replace('@',nick))
  document.querySelector('#home h1').textContent=wp.ui.call.replace('@',nick)
  document.querySelector('#wait p').textContent=wp.call.pass.replace('@',nick)
  document.querySelector('#end h1').textContent=wp.call[54]+' '+nick+wp.call[55].slice(-1)
  $('print').textContent=trial?wp.ui.continue:wp.ui.backgift
  $('print').onclick=()=>exit(trial?'continue-gift':'close-sample')
  document.querySelector('#ring .portrait').src=document.querySelector('#home .portrait').src
  for(let j=0;j<120;j++){
    const dot=document.createElement('i')
    dot.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+(1+Math.random()*2)+'px;aspect-ratio:1;opacity:'+Math.random()
    $('snow').append(dot)
  }
  const moment=event.data.moment
  const full=name==='Mia'&&moment==='help'?'samples/mia-help.mp4':
    name==='Avery'&&moment==='brave'?'samples/avery-brave.mp4':null
  $('recordingLength').textContent=full?wp.ui.full:wp.ui.partial
  movie.addEventListener('playing',()=>parent.postMessage(previewOnly?'played':'answered',location.origin),{once:true});
  movie.src=full||'clips/'+name.toLowerCase()+'.mp4'
  attachCues(movie,(full?'full-':'')+name.toLowerCase());
  $('loading').hidden=true
  page('home')
}
if(parent===window)location.replace('/es/#personalize')
else{
  window.addEventListener('message',setup)
  parent.postMessage('ready',location.origin)
}
