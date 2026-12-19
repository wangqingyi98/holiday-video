function keepsake(name,detail){
 const c=$('card'),ctx=c.getContext('2d');c.width=1500;c.height=2100;ctx.scale(1.5,1.5);
 const green='#103f37',red='#98212c',gold='#c89647',cream='#fff6de';
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function dot(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
 function line(x,y,X,Y,width,color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 function label(t,x,y,size,color,font='Georgia',style=''){ctx.font=style+' '+size+'px "Yu Gothic",Meiryo,sans-serif';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(t,x,y,y===1125?565:(y===375?749:817))}
 function star(x,y,r,col){ctx.beginPath();for(let i=0;i<10;i++){let a=i*Math.PI/5-Math.PI/2,d=i%2?r*.41:r;ctx.lineTo(x+d*Math.cos(a),y+d*Math.sin(a))}ctx.closePath();ctx.fillStyle=col;ctx.fill()}
 rect(0,0,1000,1400,green);rect(24,24,952,1352,gold);rect(27,27,946,1346,green);rect(49,49,902,1302,cream);
 for(let k of [62,70]){ctx.strokeStyle=gold;ctx.lineWidth=k===62?3:1;ctx.strokeRect(k,k,1000-2*k,1400-2*k)}
 let seed=230;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
 for(let i=0;i<14000;i++)dot(73+rand()*854,73+rand()*1254,rand()*1.4,'#a4682010');
 for(let side of [0,1]){ctx.save();if(side){ctx.translate(1000,0);ctx.scale(-1,1)}
 for(let [x,y,h] of [[120,244,33],[205,190,26]]){line(x,50,x,y,2,gold);dot(x,y,h,red);dot(x-7,y-7,h*.72,'#bc3235');star(x,y,h*.52,cream);rect(x-9,y-h-6,18,12,gold)}
 for(let f=0;f<9;f++){ctx.save();ctx.translate(29,33);ctx.rotate(f*.19);let L=170+rand()*135;line(0,0,L,0,5,green);
 for(let i=0;i<L;i+=4)for(let j of [-1,1])line(i,0,i+45,i*.02+j*(12+rand()*24)*(1-i/L),3+rand()*2,['#1d5944','#32705a','#104638'][f%3]);ctx.restore()}
 for(let i=0;i<6;i++){let x=59+rand()*138,y=56+rand()*62;for(let j=0;j<3;j++){dot(x+15*Math.cos(j*2),y+13*Math.sin(j*2),11,red);dot(x+15*Math.cos(j*2)-3,y+13*Math.sin(j*2)-3,3,'#f5936d')}}
 ctx.restore()}
 star(500,150,38,gold);for(let d of [-1,1]){star(500+62*d,154,12,gold);line(500+90*d,154,500+158*d,154,2,gold)}
 label("北極の郵便局",500,239,26,green,'Arial','bold');
 label("いい子リスト",500,375,88,red,'Georgia','bold');label("しょうじょう",500,439,27,green,'Arial','bold');
 line(270,491,730,491,2,gold);label("いつもがんばっているね",500,574,42,green,'Georgia','italic');
 label(name,500,719,Math.min(135,810/Math.max(1,name.length)*1.3),red,'Georgia','italic bold');
 let lines=[];
 const lineArray=(size)=>{
 const list=[];let row='';
 ctx.font=size+'px '+(wp.locale==='ja'?'"Yu Gothic",Meiryo,sans-serif':'Georgia');
 for(let w of (wp.locale==='ja'?Array.from(detail):detail.split(/\s+/))){
  const q=(row && wp.locale!=='ja'?row+' ':row)+w;
  if(row&&ctx.measureText(q).width>780){list.push(row);row=w}else row=q;
  if(ctx.measureText(row).width>800){let part='';for(let char of row){if(ctx.measureText(part+char).width>780){list.push(part);part=char}else part+=char}row=part}
 }
 if(row)list.push(row);
 return list
 };
 let size=43;do{size--;lines=lineArray(size)}while(lines.length>3&&size>18);
 lines.forEach((text,i)=>label(text,500,884+(i-(lines.length-1)/2)*Math.min(size*1.3,52),size,green));
  label("やさしくしてくれてありがとう。",500,995,38,green,'Georgia','italic');
 label("サンタクロース",500,1125,68,red,'"Segoe Script", cursive','italic bold');
 ctx.save();ctx.beginPath();ctx.rect(72,72,856,1256);ctx.clip();for(let [x,h] of [[130,220],[207,143],[274,90],[730,90],[818,185],[886,263]]){
 for(let k=0;k<4;k++){let y=1284-h+k*h*.2,w=h*(.16+.034*k);ctx.fillStyle=k%2?green:'#296052';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-w,y+h*.46);ctx.lineTo(x+w,y+h*.46);ctx.fill();for(let j=0;j<4;j++)dot(x+(rand()-.5)*w*1.2,y+h*.33,4,j%2?cream:gold)}
 star(x,1284-h,13,gold)}
 for(let i=0;i<6;i++)dot(80+i*171,1623+rand()*34,395,'#ebdfc0');
 ctx.restore();label('W O N D E R P O S T    •    2 0 2 6',500,1288,21,green,'Arial','bold');
 c.setAttribute('aria-label',name+' · '+"いい子リスト");
 $('saveCard').onclick=()=>{let link=document.createElement('a');link.href=c.toDataURL();link.download='Wonderpost.png';link.click();window.wpTrack?.('certificate_downloaded')}
}



const tr={"2":"無料の着信体験","3":"サンタさんの工房より","4":"無料で印刷","5":"サンタさんの「いい子リスト」賞状","6":"ニックネームと、してくれたことを一つ入力してください。クリスマスイブの贈り物に添えたり、PNGで保存したりできます。メールアドレスや登録は不要です。","7":"ニックネーム","8":"どんなことをしてくれましたか？","9":"保護者の方がニックネームだけでお作りください。学校名、住所、連絡先は入力しないでください。入力内容はこのブラウザ内で処理されます。","10":"無料で賞状を作る","11":"作成と保存にはブラウザのJavaScriptを有効にしてください。","12":"ミアの賞状の見本","13":"賞状ができました","14":"PNGを保存","15":"賞状を印刷","16":"文章を直す","17":"保護者の方へ · 1人分 4.99米ドル","18":"サンタさんに名前を呼んでもらおう","19":"7つの名前と6つのお話から選ぶ35秒の動画に、印刷用のPDFカードが付きます。この賞状で入力した文章は動画には反映されません。","20":"名前を無料で試聴","21":"「いい子リスト」の賞状の作り方","22":"ニックネームと、してくれたことを一つ書きます。学校名や住所、連絡先は入れないでください。","23":"「無料で賞状を作る」を押して、文章を確認します。","24":"「賞状を印刷」または「PNGを保存」を選びます。","25":"どんなことを書けばいい？","26":"お子さまが思い出せる出来事を、話しかけるように短く書いてみましょう。","27":"寝る前に妹に絵本を読んであげたね。","28":"最後の赤いクレヨンを友だちに貸してあげたね。","29":"弟が雪だるまを作るのを手伝ったね。","30":"賞状だけ印刷するには？","31":"作成後に","32":"「賞状を印刷」","33":"を押します。保存済みのPNG（1500×2100）を印刷する場合は、A4またはレター用紙を縦向きにして、用紙に収まるように設定してください。","34":"入力した内容は賞状のみに使われます。","35":"無料の20秒ビデオ通話","36":"で呼ばれる名前はミアかエイブリーです。","37":"賞状と合わせて、","38":"35秒の無料動画2本と印刷できる手紙","39":"や","40":"サンタさんの通話と動画の比較","41":"もどうぞ。","43":"プライバシー","44":"利用規約","45":"ご利用上の注意","gift":"@の名前を試聴","all":"7つの名前を試聴","alt":"妹に本を読んだミアに、サンタさんから届いた賞状です。","proud":"いつもがんばっているね","placeholder":"色鉛筆を貸してあげたね。","note":"@へ、メリークリスマス！ 工房にこんなお便りが届いたよ。「%」その優しさを忘れないように、私の大きな本に君の名前を書いたよ。","short":"いい子リスト","title":"サンタさんの「いい子リスト」賞状を無料で印刷"}, $=id=>document.getElementById(id);
keepsake(wp.words.names[0],tr[27]);
$('sample').src=$('card').toDataURL('image/png');
$('form').hidden=false;$('example').hidden=false;
$('form').addEventListener('submit',e=>{
 e.preventDefault();
 const name=$('name').value.trim(),detail=$('detail').value.trim();
 if(!name||!detail){const field=!name?$('name'):$('detail');field.setCustomValidity(wp.ui.printed);field.reportValidity();return}
 keepsake(name,detail);
 $('note').textContent=tr.note.split('@').map(x=>x.replace('%',()=>detail)).join(name);
 $('result').hidden=false;document.body.classList.add('ready');
 const ix=wp.keys.findIndex((v,i)=>[v,wp.words.names[i]].some(s=>s.toLowerCase()===name.toLowerCase()));
 $('giftNext').textContent=ix<0?tr.all:tr.gift.replace('@',wp.words.names[ix]);
 $('giftNext').dataset.option=ix;window.wpTrack?.('certificate_created');
 $('example').hidden=true;$('result').focus();window.scrollTo(0,0);
 $('card').setAttribute('aria-label',tr.short+' · '+name+' · '+detail);
});
$('form').addEventListener('input',e=>{
 e.target.setCustomValidity('');document.body.classList.remove('ready');$('example').hidden=false;$('result').hidden=true
});
$('edit').onclick=e=>{
 e.preventDefault();document.body.classList.remove('ready');$('example').hidden=false;$('result').hidden=true;
 $('name').focus({preventScroll:true});$('form').scrollIntoView({block:'center'});
};
$('print').onclick=()=>window.print();
