window.wpTrack = (() => {
  const pages={'/':'home','/call/':'call','/nice-list-certificate/':'certificate',
    '/watch/mia/':'mia','/watch/avery/':'avery','/compare/santa-calls/':'compare'}
  const prefix=location.pathname.match(/^\/(es|de|ja)(?=\/)/)?.[0]||''
  const page=pages[location.pathname.slice(prefix.length)]
  if(!page)return ()=>{}
  const params=new URLSearchParams(location.search)
  let ref=''
  try{ref=new URL(document.referrer).hostname.toLowerCase()}catch{}
  const from=host=>ref===host||ref.endsWith('.'+host)
  const utm=(params.get('utm_source')||'').trim().toLowerCase()
  const hosts={chatgpt:['chatgpt.com','chat.openai.com'],perplexity:['perplexity.ai'],
    gemini:['gemini.google.com'],claude:['claude.ai'],copilot:['copilot.microsoft.com'],
    gmail:['mail.google.com','gmail.com','googlemail.com','com.google.android.gm','com.google.android.gm.lite','com.google.gmail'],
    googleapp:['com.google.android.googlequicksearchbox','com.google.googlemobile','googleapp'],
    pinterest:['pinterest.com','pin.it'],bing:['bing.com'],yahoo:['search.yahoo.com','search.yahoo.co.jp','yahoo.co.jp','yahoo.com'],
    x:['x.com','t.co','twitter.com'],social:['reddit.com','facebook.com','threads.com','bsky.app','instagram.com']}
  const pins=['01-nice-list','02-kind-deed','03-christmas-eve','04-free-call','05-santa-letter','06-video-gift']
  // Opt-in browser switch, never set from a shared link. Analytics POSTs still omit cookies.
  const selfTest=()=>{
    try{return /(?:^|;\s*)__Host-wp_selftest=1(?:;|$)/.test(document.cookie)}catch{return false}
  }
  let excluded=selfTest()
  // Recheck upon returning to an open tab. Once excluded, reload to resume in a fresh visit.
  const recheck=()=>{
    if(!excluded&&selfTest()){
      excluded=true
      delete window.wpVisit
      try{sessionStorage.removeItem('wpVisit');sessionStorage.removeItem('wpJourney')}catch{}
    }
  }
  window.addEventListener?.('pageshow',recheck,true)
  window.addEventListener?.('focus',recheck)
  document.addEventListener?.('visibilitychange',recheck,true)
  const optedOut=()=>excluded||navigator.globalPrivacyControl||navigator.doNotTrack==='1'
  const disabled=optedOut()
  const internal=ref===location.hostname
  const keys=Object.keys(hosts)
  // Only web search hosts go into Google. A referrer is not evidence of a GSC click.
  const googleWeb=h=>/^(?:www\.)?google\.(?:com|cat|[a-z]{2}|(?:co|com)\.[a-z]{2})$/.test(h)
  const tag=keys.find(k=>utm===k||hosts[k].includes(utm))||
    (['google_app','google-app'].includes(utm)?'googleapp':utm==='google'||googleWeb(utm)?'google':'')
  const inferred=keys.find(k=>hosts[k].some(from))||(googleWeb(ref)?'google':ref&&!internal?'other':'direct')
  let source=tag||inferred
  if(tag==='google'&&['gmail','googleapp'].includes(inferred))source=inferred
  const pin=pins.indexOf(params.get('utm_content'))
  if(source==='pinterest'&&pin>=0)source='pin'+(pin+1)
  let entry=page
  const via=params.get('via'),src=params.get('src')
  const valid=k=>[...keys,'google','direct','other','search'].includes(k)||/^pin[1-6]$/.test(k)
  if(internal&&['call','certificate'].includes(via)&&valid(src)){
    entry=via;source=src
  }
  const ttl=1800000
  let resume=false
  const remember=()=>{try{
    sessionStorage.setItem('wpVisit',JSON.stringify({entry,source,until:Date.now()+ttl}))
  }catch{}}
  try{
    if(disabled){
      sessionStorage.removeItem('wpVisit')
      sessionStorage.removeItem('wpJourney')
    }else{
      const prev=JSON.parse(sessionStorage.getItem('wpVisit')||'null')
      if(!utm&&(internal||!ref)&&prev?.until>Date.now()&&valid(prev.source)&&Object.values(pages).includes(prev.entry)){
        entry=prev.entry;source=prev.source;resume=true
      }
      remember()
    }
  }catch{}
  if(!disabled)window.wpVisit={entry,source}

  // Optional telemetry never waits for the network or changes form, payment or media handlers.
  const send=(path,body,headers)=>{
    try{
      fetch(path,{method:'POST',body,headers,keepalive:true,credentials:'omit',
        referrerPolicy:'no-referrer',redirect:'error'}).catch(()=>{})
    }catch{}
  }
  let action=()=>{}
  if(!disabled&&typeof window.addEventListener==='function')try{
    action=observe()
  }catch{}
  function track(event,playback){
    recheck()
    if(optedOut())return
    // English full videos were never counted as name clips in the funnel.
    if(page==='home'&&event==='sample_started')return action(playback==='call'?'call_answered':'sample_started')
    send('/events',[event,entry,source].join('|'))
    // Classify the playback using existing journey labels without sending names or extra events.
    if(page==='home'&&event==='name_preview_played'){
      if(playback==='call')return action('call_answered')
      if(playback==='sample')return action('sample_started')
    }
    if(!event.startsWith('view_'))action(event)
  }
  track('view_'+page)

  function observe(){
    const key='wpJourney',lang=prefix.slice(1)||'en'
    const read=()=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')}catch{return null}}
    const fresh=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    let tab,step,events,rev,ms,lastSent,lastTouch,tick,visible,ended=false
    function start(restore){
      const prev=restore&&read(),now=Date.now()
      const keep=prev?.until>now&&/^[a-f0-9]{32}$/.test(prev.tab)&&Number.isInteger(prev.step)&&
        prev.step>0&&prev.step<100&&prev.entry===entry&&prev.source===source
      tab=keep?prev.tab:fresh()
      step=keep?prev.step+1:1
      events=[];rev=0;ms=0;lastSent=-1;lastTouch=tick=now
      visible=!document.hidden
      ended=false
      if(visible)flush()
    }
    function sample(){
      const now=Date.now()
      if(visible&&now>tick){
        // Stop after a minute with no interaction. A playing video counts as active.
        const delta=Math.min(now-tick,20000)
        if(delta>0&&Array.from(document.querySelectorAll('video')).some(v=>!v.paused&&!v.ended&&v.readyState>=2))lastTouch=now
        ms+=Math.max(0,Math.min(delta,lastTouch+60000-tick))
      }
      tick=now
      return now
    }
    function flush(event){
      recheck()
      if(ended||optedOut())return
      const now=sample(),seconds=Math.min(14400,Math.floor(ms/1000))
      if(event){
        if(events.length===24)events.shift()
        events.push([event,seconds])
      }else if(seconds===lastSent)return
      lastSent=seconds
      if(now-lastTouch>=ttl||rev>=10000)return
      const stored=read()
      // A late pagehide must not rewind a newer page's navigation counter.
      if(!rev||!stored||(stored.tab===tab&&stored.step===step)){
        try{sessionStorage.setItem(key,JSON.stringify({tab,step,entry,source,until:lastTouch+ttl}))}catch{}
        remember()
      }
      send('/journey',JSON.stringify({tab,step,page,entry,source,lang,seconds,events,rev:++rev}),{'Content-Type':'application/json'})
    }
    function touch(){
      if(ended||!visible||optedOut())return
      const now=Date.now()
      if(now-lastTouch>=ttl){
        entry=page;source='direct';window.wpVisit={entry,source}
        start(false)
      }else if(now-lastTouch>800){sample();lastTouch=now}
    }
    const record=event=>{
      if(!visible||ended)return
      touch()
      flush(event)
    }
    start(resume)
    for(const e of ['pointerdown','keydown','scroll','touchstart'])window.addEventListener(e,touch,{passive:true,capture:true})
    document.addEventListener('visibilitychange',()=>{
      if(ended)return
      if(document.hidden){flush();visible=false}
      else{visible=true;tick=Date.now();touch();flush()}
    })
    window.addEventListener('pagehide',()=>{if(visible)flush();visible=false;ended=true})
    window.addEventListener('pageshow',ev=>{
      if(!ev.persisted||optedOut())return
      const prev=read()
      if(prev?.until>Date.now()&&valid(prev.source)&&Object.values(pages).includes(prev.entry)){
        entry=prev.entry;source=prev.source
      }else{entry=page;source='direct'}
      window.wpVisit={entry,source}
      start(true)
    })
    window.setInterval(()=>{if(visible&&!ended)flush()},15000)
    document.addEventListener('click',e=>{
      const el=e.target.closest?.('button,a,[data-plan],#mini')
      if(!el)return
      if(page==='home'){
        if(el.matches('#payNow,.orderRequest button.cta'))record('checkout_clicked')
        else if(el.matches('#review'))record('review_clicked')
        else if(el.matches('[data-plan]'))record('plan_selected')
        else if(el.matches('#trial'))record('trial_started')
        else if(el.matches('#mini,#zoom'))record('letter_opened')
      }else if(page==='call'&&el.id==='start')record('call_started')
      else if(el.id==='sampleGift')record('sample_gift_clicked')
    },true)
    document.addEventListener('change',e=>{
      if(page==='home'&&e.target.id==='stock')record('name_selected')
      if(page==='home'&&e.target.id==='moment')record('story_selected')
    },true)
    if(['mia','avery'].includes(page)){
      for(const [event,label] of [['playing','sample_started'],['ended','sample_completed']])
        document.addEventListener(event,e=>{if(e.target.tagName==='VIDEO')record(label)},true)
    }
    return record
  }
  if(["call","certificate"].includes(page))for(const link of document.querySelectorAll('#giftNext,[data-gift]')){
    link.href=prefix+'/?via='+page+'&src='+source+'#personalize'
    link.addEventListener('click',()=>{
      track('gift_cta_clicked')
      // Only pass an existing catalog option across this same-tab navigation.
      try{
        const index=Number(link.dataset.option)
        if(Number.isInteger(index)&&index>=0&&index<7)
          sessionStorage.setItem('wpChoice',JSON.stringify({index,entry:page,until:Date.now()+60000}))
        else sessionStorage.removeItem('wpChoice')
      }catch{}
    })
  }
  return track
})()
window.matchedChoice=value=>typeof giftNames==="undefined"?-1:giftNames.findIndex(n=>n.toLowerCase()===value.trim().toLowerCase())
