'use strict'
function escapeText(value){
  return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}
function letter({name,lines,closing}){
let g='#16493f',r='#a33034',a='#c19045',p='#fffaee';
let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1008"><rect width="720" height="1008" fill="'+p+'"/>';
function txt(y,t,z,c=g,f='Constantia',more=''){s+='<text x="360" y="'+y+'" text-anchor="middle" font-family="'+f+', Georgia, serif" font-size="'+z+'" fill="'+c+'" '+more+'>'+escapeText(t)+'</text>'}
function dot(x,y,d,c){s+='<circle cx="'+x+'" cy="'+y+'" r="'+d+'" fill="'+c+'"/>'}
for(let i of [24,31])s+='<rect x="'+i+'" y="'+i+'" width="'+(720-2*i)+'" height="'+(1008-2*i)+'" rx="16" fill="none" stroke="'+a+'" stroke-width="'+(i==24?2:1)+'"/>'
txt(81,'N O R T H   P O L E   •   P O S T',17,g,'Arial','font-weight="bold"')
s+='<clipPath id="woods"><path d="M70 356Q80 112 360 112Q640 112 650 356Q360 454 70 356"/></clipPath><g clip-path="url(#woods)"><rect width="720" height="430" fill="#173e44"/>'
let n=77;function rand(){n=n*16807%2147483647;return n/2147483647}
for(let i=0;i<160;i++)dot(rand()*720,112+rand()*240,rand()*2+.4,p)
dot(429,179,34,'#ffe3a0');dot(442,169,31,'#173e44')
function tree(x,y,h,c){s+='<g transform="translate('+x+' '+y+') scale('+h/100+')"><path d="M0 -100L-18 -60L-10 -65L-27 -32L-15 -38L-35 0H35L15 -38L27 -32L10 -65L18 -60Z" fill="'+c+'"/></g>'}
for(let i=0;i<34;i++)tree(i*21,335,55+rand()*80,'#3d6e69')
s+='<path d="M0 328Q200 275 455 340T720 316V450H0" fill="#cce0db"/><path d="M305 341V268L349 226L393 268V341Z" fill="#ba4436"/><path d="M393 268H452V340H393Z" fill="#813433"/><path d="M405 236V201H421V237" fill="#9c4035"/><path d="M349 222H415L464 273H393Z" fill="#e2eee7"/><path d="M294 273L349 220L402 273" fill="none" stroke="#fffaee" stroke-width="12" stroke-linecap="round"/><path d="M336 341V301Q349 286 362 301V341" fill="#673532"/>'
for(let [x,y] of [[349,265],[319,308],[378,308],[410,306],[435,306]])s+='<path d="M'+(x-7)+' '+(y-10)+'h14v20h-14Z" fill="#ffd87a"/><path d="M'+x+' '+(y-10)+'v20m-7 -10h14" stroke="#a24a28"/>'
s+='<path d="M0 383Q245 334 355 335T720 302V450H0" fill="#eef4ec"/><path d="M338 335Q294 349 366 365T308 413H417Q467 380 383 360T361 335" fill="#c9dedc"/>'
for(let [x,h] of [[85,164],[145,119],[204,175],[261,91],[498,115],[563,162],[624,110]]){tree(x,369,h,'#0e3936');for(let j=0;j<13;j++){let v=rand()*.65+.22;dot(x+(rand()-.5)*h*v*.52,369-h+h*v,2.6,'#ffda87')}}
s+='</g>'
txt(502,'Dear '+name+',',72,r,'Constantia','font-style="italic"')
lines.forEach((t,i)=>txt(568+i*39,t,28))
txt(800,closing,32,g,'Constantia','font-style="italic"')
txt(863,'Merry Christmas!',26,r)
txt(938,'Santa Claus',54,r,'Segoe Script')
for(let x of [136,584]){for(let i=0;i<3;i++)s+='<ellipse cx="'+x+'" cy="893" rx="9" ry="24" fill="'+g+'" transform="rotate('+(i*55-55)+' '+x+' 916)"/>';for(let k of [-1,1])dot(x+k*7,916,7,r);dot(x,927,7,r)}
return s+'</svg>'
}


// Assemble only local copy. Customer text is assigned exclusively through textContent.
const themes = {
  custom: {
    lines: [
      'I’ve tucked a little starlight',
      'inside this letter for you.',
      'When you look up at the night sky,',
      'find a star that makes you smile.',
      'I’ll wave as I fly by!'
    ],
    sign:'With love from the North Pole'
  },

  help: {
    lines: [
      'I heard you’ve been helping at home.',
      'Do you know what I love about that?',
      'When you lend a hand, someone gets',
      'to think, “Oh, good. I don’t have',
      'to do this all by myself.”'
    ],
    reply: ['Every time you lend a hand,', 'a job for one becomes a job for two.'],
    sign: 'What a lovely gift'
  },
  tidy: {
    lines: [
      'You put your toys away all by yourself!',
      'At my workshop, every toy has a spot',
      'to sleep until Christmas. I like to think',
      'you’ve tucked your toys in, too,',
      'all ready for tomorrow’s adventures.'
    ],
    reply: ['When you put your toys away,', 'you give each one a place to sleep.'],
    sign: 'A big cheer from the elves'
  },
  brave: {
    lines: [
      'You tried something new, even with',
      'a few butterflies in your tummy.',
      'On my very first sleigh ride,',
      'I had butterflies, too. Guess what?',
      'They came along for the ride!'
    ],
    reply: ['You can feel a little nervous', 'and take a brave step just the same.'],
    sign: 'That took courage'
  },
  effort: {
    lines: [
      'Sometimes an elf puts a wheel',
      'on a toy truck and it wobbles.',
      'Then I hear two of my favorite words',
      'in the workshop. “Try again!”',
      'I’m proud of you for keeping at it.'
    ],
    reply: ['Even my elves need another try.', 'Every little step you take counts.'],
    sign: 'Keep going'
  },
  eve: {
    lines: [
      'It’s Christmas Eve. The reindeer',
      'are jingling their bells outside.',
      'When you snuggle under the covers,',
      'close your eyes and imagine a sleigh',
      'gliding over the snowy rooftops.'
    ],
    reply: ['Snuggle up this Christmas Eve.', 'The sleigh bells are ready to ring.'],
    sign: 'Sweet dreams'
  },
  turns: {
    lines: [
      'Two elves. One shiny toy train.',
      'What do you think they could say?',
      '“Your turn, then mine!”',
      'Next time you both want the same toy,',
      'try those little words and see.'
    ],
    reply: ['If you both want the same toy,', 'try saying, “Your turn, then mine!”'],
    sign: 'Have fun taking turns'
  }
}

const $=id=>document.getElementById(id)
const movie=$('movie')
const sections=document.querySelectorAll('main>section')
const motion=window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')
let delay=10, countdown, ringTimer, timeout, audio, previewOnly=false

function stopRinging(){
  clearInterval(countdown)
  clearInterval(ringTimer)
  clearTimeout(timeout)
  if(audio){if(audio.close)Promise.resolve(audio.close()).catch(()=>{});audio=null}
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
})
$('start').onclick=()=>{
  stopRinging()
  try{
    const Audio=window.AudioContext || window.webkitAudioContext
    audio=new Audio()
    if(audio.resume)Promise.resolve(audio.resume()).catch(()=>{})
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
  $('playbackHelp').hidden=true
  movie.play().catch(()=>showPlaybackHelp())
}
function play(preview){
  previewOnly=preview
  page('call')
  if(movie.readyState)movie.currentTime=0
  $('clock').textContent='Santa　00:00'
  resume()
}
$('preview').onclick=()=>play(true)
$('answer').onclick=$('again').onclick=()=>play(false)
$('resume').onclick=resume
function showPlaybackHelp(){
  if($('call').hidden||!movie.paused&&!movie.error)return
  $('playbackStatus').textContent=movie.error?'Video unavailable. Check your connection and the expiry date in your email.':''
  $('resume').textContent=movie.error?'Try again':'Tap to play'
  $('playbackHelp').hidden=false
}
movie.onerror=showPlaybackHelp
movie.onplaying=()=>$('playbackHelp').hidden=true
movie.onpause=()=>{if(!movie.ended)showPlaybackHelp()}
movie.ontimeupdate=()=>$('clock').textContent='Santa　00:'+String(Math.floor(movie.currentTime)).padStart(2,'0')
$('hang').onclick=movie.onended=()=>page(previewOnly?'home':'end')
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)return
  if(!$('call').hidden)movie.pause()
  if(!$('wait').hidden||!$('ring').hidden)page('home')
})
window.addEventListener('pagehide',stopRinging)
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
  },motion && motion.matches?0:460)
}
$('closeCard').onclick=()=>page('end')


function unavailable(permanent){
  $('errorTitle').textContent=permanent?'This gift is unavailable':'We couldn’t load your gift'
  $('errorText').textContent=permanent?'Your link may have expired or been withdrawn. Open the most recent link in your gift email.':'Check your connection and try again. If the page still won’t load, open the link in your phone’s built-in browser. You can also download the video from your gift email.'
  $('retry').hidden=permanent
  page('unavailable')
}

function renderGift({name,scene,expiresAt}){
  if(typeof name!=='string'||!name.trim()||name.length>24||
      typeof scene!=='string'||!Object.prototype.hasOwnProperty.call(themes,scene)||
      typeof expiresAt!=='string'||!Number.isFinite(Date.parse(expiresAt)))throw Error('Missing gift details')
  const expiry=new Date(expiresAt)
  const phrase=themes[scene]
  const note=$('letter')
  // The SVG is rendered from trusted, fixed assets before inserting the recipient name.
  note.innerHTML=letter({name:'',lines:phrase.lines,closing:phrase.sign+'!'})
  const svg=note.querySelector('svg')
  svg.querySelectorAll('text')[1].textContent='Dear '+name+','
  svg.setAttribute('role','img')
  svg.setAttribute('aria-label','Dear '+name+', '+phrase.lines.join(' ')+' '+phrase.sign+'! Merry Christmas! Santa Claus')
  document.querySelector('#home h1').textContent='A call for '+name
  document.querySelector('#wait p').textContent='Pass the phone to '+name
  document.querySelector('#end h1').textContent='Merry Christmas, '+name+'!'
  $('expires').textContent='Private link expires '+expiry.toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
  movie.src='./video.mp4'
  page('home')
}

async function setup(){
  page('loading')
  let timer
  try{
    const controller=window.AbortController ? new window.AbortController() : null
    const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}
    if(controller)options.signal=controller.signal
    const limit=new Promise((_,reject)=>{
      timer=setTimeout(()=>{
        reject(new Error('Gift load timed out'))
        if(controller)controller.abort()
      },16000)
    })
    const response=await Promise.race([fetch('./details',options),limit])
    if(!response.ok)return unavailable([404,410].includes(response.status))
    renderGift(await Promise.race([response.json(),limit]))
  }catch{unavailable(false)}
  finally{clearTimeout(timer)}
}
$('retry').onclick=setup
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&$('loading').hidden&&$('unavailable').hidden)page('home')
})
for(let j=0;j<94;j++){
  const dot=document.createElement('i')
  dot.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;width:'+(1+Math.random()*2)+'px;aspect-ratio:1'
  $('snow').append(dot)
}
setup()
