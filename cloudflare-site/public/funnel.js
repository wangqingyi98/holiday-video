window.wpTrack = (() => {
  const pages={'/':'home','/call/':'call','/nice-list-certificate/':'certificate',
    '/watch/mia/':'mia','/watch/avery/':'avery','/compare/santa-calls/':'compare'}
  const prefix=location.pathname.match(/^\/(es|de|ja)(?=\/)/)?.[0]||''
  const page=pages[location.pathname.slice(prefix.length)]
  if(!page)return ()=>{}
  const params=new URLSearchParams(location.search)
  const ref=document.referrer ? new URL(document.referrer).hostname : ''
  const from=host=>ref===host||ref.endsWith('.'+host)
  const utm=(params.get('utm_source')||'').toLowerCase()
  const hosts={chatgpt:['chatgpt.com','chat.openai.com'],perplexity:['perplexity.ai'],
    gemini:['gemini.google.com'],claude:['claude.ai'],copilot:['copilot.microsoft.com'],
    pinterest:['pinterest.com','pin.it'],bing:['bing.com'],x:['x.com','t.co','twitter.com'],
    social:['reddit.com','facebook.com','threads.com','bsky.app']}
  const pins=['01-nice-list','02-kind-deed','03-christmas-eve','04-free-call','05-santa-letter','06-video-gift']
  const disabled=navigator.globalPrivacyControl||navigator.doNotTrack==='1'
  const internal=ref===location.hostname
  let source=Object.keys(hosts).find(k=>utm===k||hosts[k].includes(utm)) ||
    (utm==='google'?'google':Object.keys(hosts).find(k=>hosts[k].some(from))) ||
    (/(^|\.)google\.[a-z.]+$/.test(ref)?'google':ref&&!internal?'other':'direct')
  const pin=pins.indexOf(params.get('utm_content'))
  if(source==='pinterest'&&pin>=0)source='pin'+(pin+1)
  let entry=page
  const via=params.get('via'),src=params.get('src')
  const valid=k=>[...Object.keys(hosts),'google','direct','other','search'].includes(k)||/^pin[1-6]$/.test(k)
  if(internal&&['call','certificate'].includes(via)&&valid(src)){
    entry=via;source=src
  }
  // Do not store raw URLs, queries, names or visitor IDs.
  try{
    const prev=JSON.parse(sessionStorage.getItem('wpVisit')||'null')
    if(disabled)sessionStorage.removeItem('wpVisit')
    else{
      if(!utm&&(internal||!ref)&&prev?.until>Date.now()&&valid(prev.source)&&Object.values(pages).includes(prev.entry)){
        entry=prev.entry;source=prev.source
      }
      sessionStorage.setItem('wpVisit',JSON.stringify({entry,source,until:Date.now()+1800000}))
    }
  }catch{}
  if(!disabled)window.wpVisit={entry,source}
  function track(event){
    if(navigator.globalPrivacyControl || navigator.doNotTrack==='1')return
    fetch('/events',{method:'POST',body:[event,entry,source].join('|'),keepalive:true,
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}).catch(()=>{})
  }
  track("view_"+page)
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
