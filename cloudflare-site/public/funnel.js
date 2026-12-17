window.wpTrack = (() => {
  const params=new URLSearchParams(location.search)
  const via=params.get('via')
  const entry=location.pathname==='/call/'?'call':location.pathname==='/nice-list-certificate/'?'certificate':
    ['call','certificate'].includes(via)?via:'home'
  const ref=document.referrer ? new URL(document.referrer).hostname : ''
  const src=params.get('src')
  const source=via===entry && ['pinterest','search','social','other','direct'].includes(src)?src:
    params.get('utm_source')==='pinterest'||/(^|\.)pinterest\.com$/.test(ref)?'pinterest':
    /(^|\.)(google|bing)\./.test(ref)?'search':/(^|\.)(reddit\.com|x\.com|t\.co)$/.test(ref)?'social':
    ref?'other':'direct'
  function track(event){
    if(navigator.globalPrivacyControl || navigator.doNotTrack==='1')return
    fetch('/events',{method:'POST',body:[event,entry,source].join('|'),keepalive:true,
      credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'}).catch(()=>{})
  }
  for(const link of document.querySelectorAll('#giftNext,[data-gift]')){
    link.href='/?via='+entry+'&src='+source+'#personalize'
    link.addEventListener('click',()=>{
      track('gift_cta_clicked')
      // Only pass an existing catalog option across this same-tab navigation.
      try{
        const index=Number(link.dataset.option)
        if(Number.isInteger(index)&&index>=0&&index<7)
          sessionStorage.setItem('wpChoice',JSON.stringify({index,entry,until:Date.now()+60000}))
        else sessionStorage.removeItem('wpChoice')
      }catch{}
    })
  }
  return track
})()
window.matchedChoice=value=>typeof giftNames==="undefined"?-1:giftNames.findIndex(n=>n.toLowerCase()===value.trim().toLowerCase())
