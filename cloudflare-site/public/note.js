function keepsake(name,detail){
 const c=$('card'),ctx=c.getContext('2d');c.width=1500;c.height=2100;ctx.scale(1.5,1.5);
 const green='#103f37',red='#98212c',gold='#c89647',cream='#fff6de';
 function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function dot(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()}
 function line(x,y,X,Y,width,color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke()}
 function label(t,x,y,size,color,font='Georgia',style=''){ctx.font=style+' '+size+'px '+font;ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(t,x,y,850)}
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
 label('N O R T H   P O L E',500,239,26,green,'Arial','bold');
 label('The Nice List',500,375,110,red,'Georgia','bold');label('C E R T I F I C A T E',500,439,27,green,'Arial','bold');
 line(270,491,730,491,2,gold);label('This Christmas, I’m proud of you,',500,574,42,green,'Georgia','italic');
 label(name,500,733,Math.min(166,1100/name.length),red,'Georgia','italic bold');
 let lines=[''];ctx.font='42px Georgia';for(let w of detail.split(/\s+/)){let i=lines.length-1;if(ctx.measureText(lines[i]+w).width>762)lines.push('');lines[lines.length-1]+=w+' '}lines.forEach((l,i)=>label(l.trim(),500,883+(i-(lines.length-1)/2)*54,42,green));
 label('Thank you for being so kind.',500,995,38,green,'Georgia','italic');
 label('Santa Claus',500,1125,78,red,'"Segoe Script", cursive','italic bold');
 ctx.save();ctx.beginPath();ctx.rect(72,72,856,1256);ctx.clip();for(let [x,h] of [[130,220],[207,143],[274,90],[730,90],[818,185],[886,263]]){
 for(let k=0;k<4;k++){let y=1284-h+k*h*.2,w=h*(.16+.034*k);ctx.fillStyle=k%2?green:'#296052';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-w,y+h*.46);ctx.lineTo(x+w,y+h*.46);ctx.fill();for(let j=0;j<4;j++)dot(x+(rand()-.5)*w*1.2,y+h*.33,4,j%2?cream:gold)}
 star(x,1284-h,13,gold)}
 for(let i=0;i<6;i++)dot(80+i*171,1623+rand()*34,395,'#ebdfc0');
 ctx.restore();label('W O N D E R P O S T    •    2 0 2 6',500,1288,21,green,'Arial','bold');
 c.setAttribute('aria-label',name+'’s Nice List certificate');
 $('saveCard').onclick=()=>{let link=document.createElement('a');link.href=c.toDataURL();link.download=name+'-Nice-List.png';link.click();window.wpTrack?.('certificate_downloaded')}
}


const $=id=>document.getElementById(id);
$('form').oninput=()=>{$('result').hidden=true};
$('form').onsubmit=e=>{e.preventDefault();let n=$('name').value.trim(),d=$('detail').value.trim();if(!n||!d)return;keepsake(n,d);$('note').textContent='Ho ho ho! Merry Christmas, '+n+'! A little note arrived at my workshop about something wonderful you did. It says, “'+d+'” That kindness deserves a place in my big book. Merry Christmas, my dear friend!';$('result').hidden=false;$('result').focus();$('result').scrollIntoView({block:'start'})}