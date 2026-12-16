'use strict'
const $=id=>document.getElementById(id)
const labels={review:'待审核',quote:'待报价',held:'已暂缓',blocked:'交付受阻',ready:'已备好',quoted:'已报价',
  pending:'待模拟付款',working:'正在生成',retry:'等待重试',queued:'排队中',refunded:'已退款',expired:'已过期'}
const plans={single:'单份礼物',family:'家庭套装',custom:'个性定制'}
const moments={help:'在家帮忙',tidy:'收拾玩具',brave:'勇敢尝试',effort:'坚持努力',eve:'平安夜',turns:'轮流分享'}
const changes={...labels,test_paid:'模拟付款成功',approve:'审核通过',hold:'暂缓交付',resume:'重新审核',reopen:'重新报价',ready:'已放入测试收件箱',quote:'定制询价',quoted:'已保存报价'}
const time=ms=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(ms)
const price=cents=>cents?'$'+(cents/100).toFixed(2):'未收款'
const sheet=$('sheet'),ask=$('ask'),content=$('content')
const errors={400:'请检查输入。',401:'请登录后再试。',403:'无权操作，请重新登录并刷新。',404:'订单已失效，请刷新列表。',409:'订单状态已改变，请关闭详情后刷新。',422:'请检查测试订单内容。',503:'暂时无法处理，请稍后重试。'}
let orders=[],busy=false,requestId=0
function el(parent,tag,text,cls=''){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  node.textContent=text
  parent.append(node)
  return node
}
function button(parent,text,cls,fn){
  const b=el(parent,'button',text,cls)
  b.onclick=fn
  return b
}
async function api(action,args={}){
  const r=await fetch('/ops',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...args}),cache:'no-store'})
  if(r.status===401&&location.hostname==='127.0.0.1'){
    $('login').hidden=false
    $('board').hidden=true
  }
  if(!r.ok)throw Error(errors[r.status]||'连接失败，请重试。')
  return r.json()
}
function select(value){
  $('filter').value=value
  draw()
}
const match=(o,val)=>val==='all'||val===o.state||
  (val==='blocked'&&o.state==='held')||(val==='todo'&&['quote','review','blocked','held'].includes(o.state))||
  (val==='progress'&&['queued','retry','working'].includes(o.state))
function draw(){
  const value=$('filter').value,q=$('q').value.trim().replace(/^#/,'').toLowerCase()
  for(const b of $('numbers').querySelectorAll('button')){
    const n=orders.filter(o=>match(o,b.dataset.filter)).length
    b.lastElementChild.textContent=n
    b.classList.toggle('attention',!!n&&b.dataset.filter==='blocked')
    b.setAttribute('aria-pressed',String(value===b.dataset.filter))
  }
  const rows=orders.filter(o=>match(o,value)&&(!q||[o.id,...o.names].join(' ').toLowerCase().includes(q)))
  $('count').textContent=rows.length+' 笔'+(orders.length>=500?' · 最近 500 笔':'')
  $('rows').replaceChildren()
  for(const o of rows){
    const b=button($('rows'),'','row',()=>detail(o.id))
    const id=el(b,'span','','identity')
    el(id,'strong',o.names.join(' & '))
    el(id,'small','#'+o.id.slice(0,8).toUpperCase())
    el(b,'span',plans[o.plan],'kind')
    el(b,'span',labels[o.state],'pill '+o.state)
    el(b,'span',price(o.cents),'money')
    el(b,'span',time(o.created),'when')
    el(b,'span','›','chev').setAttribute('aria-hidden','true')
  }
  $('empty').hidden=!!rows.length
  if(!rows.length){
    const filtered=orders.length||value!=='all'||q
    $('emptyTitle').textContent=filtered?'没有匹配的订单':'还没有测试订单'
    $('emptyText').textContent=filtered?'试试清空名字和状态筛选。':document.documentElement.dataset.linked?'等待邀请订单确认。':'试试自动交付、留言审核、缺片拦截和定制报价。'
    $('emptyAction').textContent=filtered?'清除筛选':'创建四笔样例'
    $('emptyAction').onclick=filtered?()=>{$('q').value='';select('all')}:()=>runExamples(['family','quote','inventory','review'])
  }
}
async function refresh(){
  const rid=++requestId
  $('error').textContent=''
  $('reload').disabled=true
  try{
    const data=await api('list')
    if(data.network){
      const {errors,waiting,published,lastSync}=data.network
      $('scope').textContent='同步于 '+new Date(lastSync).toLocaleTimeString('zh-CN')+' · 公网已放行 '+published+' 单 · 等待确认 '+waiting+' 单 · 不发邮件。'+
        (errors?' 有 '+errors+' 单同步异常，已备好仅代表本机状态。':'')
    }
    if(requestId!==rid)return
    orders=data.rows
    $('board').hidden=$('login').hidden===false
    $('fresh').textContent='更新于 '+time(Date.now())+' 北京时间'
    draw()
  }catch(e){
    $('error').textContent=e.message
    $('count').textContent='读取失败'
  }finally{if(requestId===rid)$('reload').disabled=false}
}
function open(title){
  $('issue').textContent=''
  $('sheetTitle').textContent=title
  content.replaceChildren()
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
}
function confirmAction(title,desc,fn,danger=false){
  $('askTitle').textContent=title
  $('askText').textContent=desc
  $('askError').textContent=''
  $('yes').className=danger?'danger':'primary'
  $('yes').onclick=async()=>{
    if(busy)return
    busy=true
    $('yes').disabled=$('cancel').disabled=true
    try{
      await fn()
      ask.close()
    }catch(e){$('askError').textContent=e.message}
    finally{busy=false;$('yes').disabled=$('cancel').disabled=false}
  }
  ask.showModal()
}
async function detail(id){
  open('读取订单…')
  try{
    const o=await api('detail',{id})
    if(sheet.open&&$('sheetTitle').textContent==='读取订单…')show(o)
  }catch(e){$('issue').textContent=e.message}
}
function show(o){
  open('#'+o.id.slice(0,8).toUpperCase()+' · '+plans[o.plan])
  el(content,'span',labels[o.state],'pill '+o.state)
  el(content,'p',time(o.created)+' 北京时间 · '+price(o.cents)+' · '+o.contact,'sub')
  const info={
    review:'核对留言、名字和场景。通过后整单进入交付队列。',
    held:'已暂缓。重新审核后仍需手动放行。',
    blocked:o.fault==='inventory'?'缺少同名视频，或文件校验失败。请先补齐对应素材。家庭单不会只放行一份。':'贺卡生成失败。检查排版后可重试，系统不会重复交付。',
    ready:'礼物已进入测试收件箱。链接有效至 '+(o.expires?time(o.expires):'七天后')+'（北京），没有发送真实邮件。',
    quote:'检查发音提示和台词后填写报价。报价只保存在沙盒，不收款、不制作视频。',
    quoted:'已记录 '+price(o.offer)+' 报价，尚未通知家长或收款。',pending:'等待家长在测试结账页完成模拟付款。',
    refunded:'已撤销整单的来电、视频及贺卡链接。已下载的副本无法收回。',
    expired:'礼物链接已过期。',queued:'等待处理。',working:'正在校验视频和生成贺卡。',retry:'稍后自动重试。'
  }
  el(content,'p',info[o.state])
  o.items.forEach((k,i)=>{
    const box=el(content,'article','')
    el(box,'h3',k.name+' · '+moments[k.moment])
    if(o.plan!=='custom')el(box,'p',k.confirmed===true?'家长已确认读音':k.confirmed===false?'家长尚未确认读音':'未记录读音确认','sub')
    if(k.pronunciation)el(box,'p','读音提示　'+k.pronunciation)
    if(k.script)el(box,'p','定制台词　'+k.script)
    if(k.note)el(box,'p','贺卡留言　'+k.note)
    if(k.christmasEve)el(box,'p','已确认 12 月 24 日播放','sub')
    const gift=o.gifts?.[i]
    if(gift){
      el(box,'p',gift.sample?'20 秒同名样片 · 信件按选择生成':'库存成片 · 独立礼物','sub')
      const links=el(box,'div','','links')
      for(const [file,title] of [['','打开来电'],['video.mp4','视频'],['letter.pdf','贺卡 PDF']]){
        const a=el(links,'a',title,'file')
        a.href=gift.path+file
        a.target='_blank';a.rel='noopener noreferrer'
        a.setAttribute('aria-label',k.name+' '+title)
        if(file)a.download=k.name+'-'+file
      }
    }
  })
  if(o.state==='quote'){
    const label=el(content,'label','报价（美元，最低 $9.99）')
    const amount=el(label,'input','')
    amount.type='number';amount.id='amount';amount.inputMode='decimal';amount.min='9.99';amount.max='999.99';amount.step='0.01';amount.value='9.99';amount.required=true
  }
  if(o.gifts?.length){
    const inbox=el(content,'details','')
    el(inbox,'summary','查看家长收到的英文邮件样稿')
    const letter=el(inbox,'article','')
    letter.lang='en'
    el(letter,'h3',o.gifts.length===1?'Your Santa gift is ready':'Your Santa gifts are ready')
    el(letter,'p','Hello! Turn up the volume and open the gift on your phone. Set a delay, leave the page open and let your child answer. After the video, tap the envelope to read the letter.')
    for(const g of o.gifts){
      const a=el(letter,'a','Open the gift for '+g.name,'file')
      a.href=g.path;a.target='_blank';a.rel='noopener noreferrer'
    }
    el(letter,'p','Save the video and printable letter from the gift page before '+new Date(o.expires).toISOString().slice(0,16).replace('T',' ')+' UTC. The incoming call plays in your browser only. Please keep your links private.')
    el(letter,'p','Merry Christmas from Wonderpost!')
    el(letter,'small','Test preview. No email has been sent.','sub')
  }
  const bar=el(content,'div','','actions')
  function act(action,title,desc,danger=false,secondary=false){
    button(bar,title,secondary?'':danger?'danger':'primary',()=>{
      const args={id:o.id,version:o.version}
      if(action==='quote'){
        if(!$('amount').reportValidity())return
        args.amount=Math.round(Number($('amount').value)*100)
        desc='将 '+price(args.amount)+' 保存为模拟报价，家长不会收到消息。'
      }
      confirmAction(title+'？',o.names.join(' & ')+' · '+desc,async()=>{
        const next=await api(action,args)
        show(next)
        await refresh()
        $('announce').textContent=labels[next.state]
      },danger)
    })
  }
  if(o.state==='review'){
    act('approve','审核通过并交付',document.documentElement.dataset.linked?'通过后将生成新贺卡，并把视频和 PDF 上传到独立公网测试服务。不会发送邮件。':'将检查库存并生成贺卡，结果只会进入测试收件箱。')
    act('hold','暂缓','停止交付，保留家长原文。',false,true)
  }
  if(o.state==='held')act('resume','重新审核','返回待审核列表，不会自动交付。')
  if(o.state==='blocked')act('retry','重新校验','重新检查全单，缺片或文件异常仍将暂停。')
  if(o.state==='quote')act('quote','保存报价','')
  if(o.state==='quoted')act('reopen','修改报价','撤下现有测试报价，回到待报价。')
  if(['working','queued','retry'].includes(o.state))button(bar,'刷新状态','primary',async()=>{await refresh();await detail(o.id)})
  if(!document.documentElement.dataset.linked&&o.paid&&!['expired','refunded'].includes(o.state))act('refund','模拟退款','撤销整单链接。此操作无法撤销，不涉及资金。',true,true)
  const history=el(content,'details','')
  el(history,'summary','处理记录 · 当前批次尝试 '+o.attempts+' 次')
  const list=el(history,'ol','')
  for(const {at,event} of [...o.events].reverse())el(list,'li',time(at)+'　'+(changes[event]||event))
}
let sampleRequest
async function runExamples(kinds){
  if(busy)return
  busy=true
  const error=sheet.open?$('issue'):$('error')
  const signature=kinds.join()
  if(sampleRequest?.signature!==signature)sampleRequest={signature,keys:kinds.map(()=>crypto.randomUUID())}
  error.textContent=''
  const trigger=document.activeElement
  if(trigger instanceof HTMLButtonElement)trigger.disabled=true
  $('emptyAction').disabled=true
  $('announce').textContent='正在创建样例，请稍候。'
  try{
    let data
    for(const [i,kind] of kinds.entries())data=await api('example',{kind,key:sampleRequest.keys[i]})
    sampleRequest=null
    $('q').value='';$('filter').value='all'
    await refresh()
    if(kinds.length===1)show(data)
    else if(sheet.open)sheet.close()
    $('announce').textContent='已创建 '+kinds.length+' 笔测试订单'
  }catch(e){error.textContent=e.message}
  finally{busy=false;$('emptyAction').disabled=false;if(trigger instanceof HTMLButtonElement)trigger.disabled=false}
}
$('new').onclick=()=>{
  open('新建测试单')
  el(content,'p','使用虚构信息模拟付款和交付，不会产生费用。','sub')
  for(const [kind,title,desc] of [
    ['review','Mia · 留言审核','核对睡前故事留言，测试放行或暂缓'],
    ['family','Mia & Avery · 家庭套装','自动准备两份独立礼物和下载链接'],
    ['inventory','Emma · 缺片拦截','缺少同名视频时整单暂停'],
    ['quote','Sophia · 定制询价','检查读音和台词，保存模拟报价'],
    ['single','Mia · 普通单','无需人工审核，自动进入测试收件箱']
  ]){
    const b=button(content,title,'case',()=>runExamples([kind]))
    el(b,'span',desc,'sub')
  }
  button(content,'创建前四笔样例','case primary',()=>runExamples(['family','quote','inventory','review']))
}
$('rules').onclick=()=>{
  open('交付规则')
  for(const [title,desc] of [
    ['普通单自动处理','模拟付款后校验同名视频，再按本单内容生成 PDF。家庭两份必须一起通过。'],
    ['留言和读音待审','家长自由留言或未确认读音时需人工核对。定制只保存询价和报价。'],
    ['失败时怎么处理','缺片立即暂停。贺卡生成最多尝试三次，失败后由你重试。刷新列表会接手中断的任务。'],
    document.documentElement.dataset.linked?['联网测试范围','仅使用虚构资料。审核通过后上传至独立沙盒，退款由 Waffo 回调确认。']:['私有测试范围','仅测试收件箱。礼物链接七天有效，模拟退款立即撤销。请勿使用真实儿童资料。']
  ]){el(content,'h3',title);el(content,'p',desc,'sub')}
}
$('filter').onchange=draw
$('q').oninput=draw
$('numbers').querySelectorAll('button').forEach(b=>b.onclick=()=>select($('filter').value===b.dataset.filter?'all':b.dataset.filter))
$('close').onclick=()=>sheet.close()
$('cancel').onclick=()=>ask.close()
ask.oncancel=e=>{if(busy)e.preventDefault()}
$('reload').onclick=refresh
$('login').onsubmit=async e=>{
  e.preventDefault()
  try{await api('login',{code:$('pass').value});$('login').hidden=true;$('pass').value='';await refresh()}
  catch(e){$('error').textContent=e.message}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!sheet.open&&!busy&&$('login').hidden)refresh()})
setInterval(()=>{if(!document.hidden&&!busy&&!sheet.open&&$('login').hidden)refresh()},45000)
refresh()
