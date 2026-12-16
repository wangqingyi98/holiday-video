function escapeText(value){
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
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


// The six middle sections match the recorded messages. Parent quotes stay in the letter.
const themes = {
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

function quoteLines(note) {
  if (typeof note !== 'string' || note.length > 80 ||
      !/^[A-Za-zÀ-ÖØ-öø-ÿ’',.!? -]*$/u.test(note)) {
    throw Error('Use a short English sentence without links, numbers or markup.')
  }
  const text = note.trim().replace(/ +/g,' ')
  if (!text) return []
  if (!/[a-z]/i.test(text) || /[a-z]\.[a-z]/i.test(text)) throw Error('Check the sentence and remove links.')
  const quoted = '“' + text + (/[.!?]$/.test(text) ? '' : '.') + '”'
  // Reserve extra width for capitals and wide letters. Never clip a family’s note.
  const width = str => Array.from(str).reduce((n,ch)=>n+(/[MWmw]/.test(ch)?1.85:/[A-ZÀ-ÖØ-Þ]/.test(ch)?1.45:1),0)
  if (width(quoted)<=30) return [quoted]
  const splits = []
  for(let i=0;i<quoted.length;i++){
    if(quoted[i]===' ') splits.push([quoted.slice(0,i),quoted.slice(i+1)])
  }
  const widest = pair => Math.max(...pair.map(width))
  const best = splits.sort((a,b)=>widest(a)-widest(b))[0]
  if(!best || widest(best)>30) throw Error('Shorten the family note to fit two lines.')
  return best
}

function compose(order){
  if(!['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam'].includes(order.name)) throw Error('Unknown name or scene.')
  return composeCustom(order)
}

function composeCustom({name,moment,note='',christmasEve=false}){
  if(typeof name!=='string'||name.length>14||!/^\p{L}+(?:['’ -]\p{L}+)*$/u.test(name)) throw Error('Enter a first name using up to 14 letters.')
  if(
     typeof moment!=='string'||!Object.hasOwn(themes,moment)) throw Error('Unknown name or scene.')
  if(moment==='eve'&&christmasEve!==true) throw Error('Confirm the family will play this on December 24.')
  const theme=themes[moment]
  const quote=quoteLines(note)
  const lines=quote.length ? ['A note from home says,',...quote,...theme.reply] : [...theme.lines]
  return {name,lines,closing:theme.sign+', '+name+'!'}
}
