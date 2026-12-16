// Only for the loopback and owner-private rehearsals, never a payment client.
window.localFlow=async function localFlow(order){
  const body=document.getElementById('body')
  const dialog=document.getElementById('panel')
  const current=document.createElement('div')
  body.replaceChildren(current)
  const email='parent-'+order.key.slice(0,8)+'@example.com'
  const headings={pending:'Test checkout',review:'Waiting for review',quote:'Quote request saved',
    blocked:'Delivery on hold',ready:'Your test inbox',working:'Preparing your gift',queued:'In the queue',
    held:'Your gift is on hold',quoted:'Your test quote is ready',
    retry:'Preparing another attempt',refunded:'Test refund recorded',expired:'Gift links expired'}
  const details={
    pending:'Simulate a successful payment. No card or money is involved.',
    quote:'A custom script or name needs a separate quote. No checkout was created.',
    ready:'Your gift links are ready. No email was sent. Links expire in seven days.',
    review:'We need to check your note or pronunciation before preparing this order.',
    held:'This gift is waiting for a manual check. No files have been released.',
    quoted:'The proposed test price is available below. No video was recorded and no payment was taken.',
    blocked:'An item is missing or could not be verified. No partial delivery was released.',
    working:'The PDF and video are being checked together.',queued:'Waiting to prepare your gift.',
    retry:'We will try again. No duplicate message will be sent.',
    refunded:'Access to every gift in this order has been revoked.',
    expired:'These links are no longer active.'}
  function element(tag,text,cls,fn){
    const node=document.createElement(tag)
    node.textContent=text
    if(cls)node.className=cls
    if(fn)node.onclick=fn
    current.append(node)
    return node
  }
  let id
  async function submit(action){
    if(!current.isConnected||!dialog.open)return
    current.replaceChildren()
    element('p',action==='simulate'?'Verifying test payment and preparing files…':'Checking test order…')
    try{
      const response=await fetch(id?'/flow/'+id+'/'+action:'/flow/orders',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(id?{key:order.key}:{...order,email})})
      if(!response.ok)throw Error('Unavailable')
      const row=await response.json()
      id=row.id
      if(!current.isConnected||!dialog.open)return
      current.replaceChildren()
      element('h2',headings[row.state]).id='title'
      element('small','Test only · '+(row.cents?'USD $'+(row.cents/100).toFixed(2):'No charge'))
      element('p',details[row.state])
      if(row.state==='quoted'&&row.offer)element('h3','Your quote · $'+(row.offer/100).toFixed(2))
      const label=element('p',email+' · '+id)
      label.style.fontSize='14px'
      label.style.overflowWrap='anywhere'
      if(row.state==='pending')element('button','Simulate payment · $0 charged','cta',()=>submit('simulate')).id='simulate'
      if(row.delivery)for(const item of row.delivery.gifts){
        element('h3',item.name+(item.sample?' · 20s sample':' · Stock video'))
        for(const [file,title] of [['','Open Santa call'],['letter.pdf','Save letter'],['video.mp4','Save video']]){
          const a=element('a',title,'link')
          a.style.display='inline-block'
          a.style.marginRight='14px'
          a.href=item.path+file
          if(file)a.download=item.name+'-'+file
          else {a.target='_blank';a.rel='noopener'}
        }
      }
      if(['review','held','quote','quoted','blocked','working','retry','queued'].includes(row.state))
        element('button','Refresh status','cta',()=>submit('status')).id='refresh'
      if(['ready','review','held','blocked','retry','queued','working'].includes(row.state))
        element('button','Simulate refund','link',()=>submit('refund')).id='refund'
      element('button','Back to gift builder','cta',()=>dialog.close())
      dialog.scrollTop=0
    }catch{
      current.replaceChildren()
      element('p','The test could not finish. Retry the same order.')
      element('button','Retry','cta',()=>submit(action))
    }
  }
  await submit('orders')
}
