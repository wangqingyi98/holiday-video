'use strict'

// Only catalog keys become media paths. The display name never goes to analytics.
function createGiftPreview(names,displayName=name=>name,onConfirm=null){
  const lang=document.documentElement.lang
  const text={
    en:{play:'Hear Santa say “@” · 10s',stop:'Stop greeting',loading:'Loading greeting…',waiting:'Getting the audio for @…',
      playing:'Santa’s greeting for @ · 10s',again:'Tap to hear the greeting again.',error:'Couldn’t play the greeting. Tap to try again.',
      slow:'The call is taking longer than expected. Close this window and try again.'},
    es:{play:'Escuchar «Hola, @» · 10 s',stop:'Detener el saludo',loading:'Cargando el saludo…',waiting:'Preparando el audio para @…',
      playing:'Un saludo para @ · 10 s',again:'Puedes volver a escuchar el saludo.',error:'No se pudo reproducir el saludo. Toca de nuevo para reintentarlo.',
      slow:'La llamada tarda en cargar. Cierra esta ventana y vuelve a intentarlo.'},
    de:{play:'Gruß für @ hören · 10 Sek.',stop:'Gruß stoppen',loading:'Gruß wird geladen…',waiting:'Audio für @ wird geladen…',
      playing:'Ein Gruß für @ · 10 Sek.',again:'Tippe, um den Gruß noch einmal zu hören.',error:'Der Gruß konnte nicht abgespielt werden. Bitte tippe erneut.',
      slow:'Der Anruf lädt noch. Schließe das Fenster und versuche es erneut.'},
    ja:{play:'@の名前を試聴 · 10秒',stop:'再生を停止',loading:'読み込み中…',waiting:'@へのあいさつを準備しています。',
      playing:'@へのあいさつを再生中 · 10秒',again:'もう一度タップすると聞き直せます。',error:'再生できませんでした。もう一度タップしてください。',
      slow:'読み込みに時間がかかっています。閉じてからもう一度お試しください。'}
  }[lang]
  const by=id=>document.getElementById(id)
  const row=by('hearRow'),button=by('hear'),status=by('heard'),confirm=by('confirmSound')
  const hint=status.textContent,dialog=by('theater'),preparing=by('preparing'),loadingCall=preparing.textContent
  let key,confirmed=false,clip=null,stallTimer,frameTimer,frame=null
  const label=s=>s.replace('@',()=>displayName(key))
  function busy(value){
    if(value){
      button.setAttribute('aria-busy','true')
      button.setAttribute('aria-disabled','true')
    }else{
      button.removeAttribute('aria-busy')
      button.removeAttribute('aria-disabled')
    }
  }
  function stop(message){
    clearTimeout(stallTimer)
    const old=clip
    clip=null
    if(old){old.pause();old.removeAttribute('src');old.load();old.remove()}
    busy(false)
    button.removeAttribute('data-playing')
    button.style.removeProperty('--played')
    if(confirm&&confirm.disabled)confirm.hidden=true
    button.textContent=key?label(text.play):''
    status.removeAttribute('data-error')
    status.textContent=message||(confirmed?label('You confirmed how Santa says @.'):hint)
  }
  function choose(name,checked=false){
    key=names.includes(name)?name:null
    confirmed=!!key&&checked
    row.hidden=!key
    if(confirm){confirm.disabled=true;confirm.hidden=true}
    stop()
  }
  if(confirm)confirm.onclick=()=>{
    if(!key||confirm.disabled||!onConfirm?.(key))return
    confirmed=true
    confirm.hidden=confirm.disabled=true
    stop()
    button.focus({preventScroll:true})
  }
  button.onclick=()=>{
    if(!key)return
    if(clip){if(!button.hasAttribute('aria-busy'))stop();return}
    // One play request per tap, even when a slow network causes repeated taps.
    const audio=document.createElement('audio')
    clip=audio
    let counted=false
    function fail(){
      if(clip!==audio)return
      stop(text.error)
      status.setAttribute('data-error','')
      if(confirm)confirm.hidden=confirm.disabled=true
    }
    function loading(){
      if(clip!==audio||button.hasAttribute('aria-busy'))return
      busy(true)
      button.removeAttribute('data-playing')
      button.textContent=text.loading
      status.removeAttribute('data-error')
      status.textContent=label(text.waiting)
      stallTimer=setTimeout(fail,12000)
    }
    audio.onwaiting=loading
    audio.onplaying=()=>{
      if(clip!==audio)return
      clearTimeout(stallTimer)
      busy(false)
      button.setAttribute('data-playing','')
      button.textContent=text.stop
      status.textContent=label(text.playing)
      if(confirm&&!confirmed)confirm.hidden=false
      if(!counted){counted=true;window.wpTrack?.('name_preview_played')}
    }
    audio.ontimeupdate=()=>{
      if(clip!==audio)return
      if(audio.duration)button.style.setProperty('--played',100*audio.currentTime/audio.duration+'%')
      // English keeps its explicit, optional pronunciation check after audible playback.
      if(confirm&&!confirmed&&!audio.error&&!audio.muted&&audio.volume>0&&audio.played.length&&
        audio.played.start(0)<.25&&audio.played.end(0)>=1.5)confirm.disabled=false
    }
    audio.onpause=()=>{if(clip===audio&&!audio.ended)stop()}
    audio.onended=()=>{if(clip===audio)stop(text.again)}
    audio.onerror=fail
    audio.hidden=true
    audio.src='gift/clips/'+key.toLowerCase()+'.m4a'
    row.append(audio)
    loading()
    audio.play().catch(fail)
  }
  window.addEventListener('pagehide',()=>stop())
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&clip)stop()})

  function clear(){
    clearTimeout(frameTimer)
    preparing.hidden=true
    frame?.remove()
    frame=null
    proof=afterCall=null
    window.removeEventListener('message',receive)
  }
  function close(){dialog.close();clear()}
  by('exit').onclick=close
  dialog.onclose=()=>{if(!dialog.open)clear()}
  let proof,afterCall,fullVideo
  function receive(e){
    if(!frame||e.source!==frame.contentWindow||e.origin!==location.origin)return
    if(e.data==='ready'){
      clearTimeout(frameTimer)
      preparing.hidden=true
      e.source.postMessage({type:'proof',...proof},location.origin)
    }else if(e.data==='played'||e.data==='answered'){
      const type=e.data==='answered'?'call':'sample'
      window.wpTrack?.(fullVideo?'sample_started':'name_preview_played',type)
    }else if(e.data==='close-sample'||e.data==='continue-gift'){
      const next=e.data==='continue-gift'&&proof.trial?afterCall:null
      close()
      next?.()
    }
  }
  function open(data,next,completeSample=false){
    if(dialog.open||!key||data.name!==key||data.sample!==key)return
    stop()
    clear()
    proof=data
    afterCall=next
    fullVideo=completeSample
    frame=document.createElement('iframe')
    frame.title=dialog.getAttribute('aria-label')
    frame.src=(lang==='en'?'gift/player.html':'gift/player')+'?v=20261223-2'
    frame.allow='autoplay; fullscreen'
    preparing.textContent=loadingCall
    preparing.hidden=false
    frameTimer=setTimeout(()=>{preparing.textContent=text.slow},12000)
    window.addEventListener('message',receive)
    dialog.append(frame)
    dialog.showModal()
  }
  return {choose,stop,open}
}
