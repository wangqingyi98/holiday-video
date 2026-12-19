'use strict'
function escapeText(value){
  return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}
function letter({name,lines,closing,lang}){
const m=lang?editions[lang]:null
let g='#16493f',r='#a33034',a='#c19045',p='#fffaee';
let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1008"><rect width="720" height="1008" fill="'+p+'"/>';
function txt(y,t,z,c=g,f='Constantia',more=''){s+='<text x="360" y="'+y+'" text-anchor="middle" font-family="'+f+', Georgia, serif" font-size="'+z+'" fill="'+c+'" '+more+'>'+escapeText(t)+'</text>'}
function dot(x,y,d,c){s+='<circle cx="'+x+'" cy="'+y+'" r="'+d+'" fill="'+c+'"/>'}
for(let i of [24,31])s+='<rect x="'+i+'" y="'+i+'" width="'+(720-2*i)+'" height="'+(1008-2*i)+'" rx="16" fill="none" stroke="'+a+'" stroke-width="'+(i==24?2:1)+'"/>'
txt(81,m?m.post:'N O R T H   P O L E   •   P O S T',17,g,'Arial','font-weight="bold"')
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
txt(502,m?m.hello.replace('@',name):'Dear '+name+',',lang==='ja'?54:72,r,'Constantia','font-style="italic"')
lines.forEach((t,i)=>txt(568+i*39,t,28))
txt(800,closing,32,g,'Constantia','font-style="italic"')
txt(863,m?m.wish:'Merry Christmas!',26,r)
txt(938,m?m.signature:'Santa Claus',lang==='de'?35:lang==='ja'?36:54,r,'Segoe Script')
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


// The optional link fragment only localizes loading and error messages.
// The authorized order determines the actual recording, captions and letter.
const editions = {
  "es": {
    "1": "Preparando la llamada…",
    "2": "¿Tarda demasiado?",
    "3": "Vuelve a cargar la página",
    "4": "o usa el navegador de tu móvil.",
    "5": "Activa JavaScript o usa los enlaces de descarga del correo.",
    "7": "No se encuentra este regalo",
    "8": "Reintentar",
    "9": "¿Necesitas ayuda? Responde al correo del regalo.",
    "10": "Guarda este enlace en privado.",
    "11": "✦ POLO NORTE ✦",
    "12": "¿Cuándo quieres que suene?",
    "13": "Ahora",
    "14": "10 s",
    "15": "30 s",
    "16": "Preparar la sorpresa",
    "17": "Deja esta página abierta con el sonido activado.",
    "18": "Vídeo pregrabado con IA · Sin cámara ni micrófono",
    "19": "▷ Ver solo el vídeo",
    "20": "Guardar vídeo · MP4",
    "21": "Guardar tarjeta · PDF",
    "22": "✦ POLO NORTE ✦",
    "23": "Prepárate para contestar",
    "24": "Cancelar",
    "25": "Videollamada entrante",
    "26": "Papá Noel",
    "27": "POLO NORTE",
    "28": "Rechazar",
    "29": "Aceptar",
    "30": "Papá Noel　00:00",
    "31": "Toca para reproducir",
    "32": "Volver a la configuración",
    "33": "✦ CORREO DEL POLO NORTE ✦",
    "35": "Abre tu carta de Papá Noel",
    "36": "Volver a ver el vídeo",
    "37": "Preparar otra llamada",
    "38": "Descargar tarjeta de recuerdo · PDF",
    "39": "Volver al resumen",
    "title": "Una llamada de Papá Noel para ti",
    "delay": "Espera antes de la llamada",
    "finish": "Finalizar llamada",
    "video": "Un mensaje de Papá Noel en vídeo",
    "home": "Una llamada para @",
    "pass": "Pásale el móvil a @",
    "end": "¡Feliz Navidad, @!",
    "file": "No se puede reproducir el vídeo. Revisa la conexión y la fecha de caducidad en el correo.",
    "missing": "Es posible que el enlace haya caducado o se haya desactivado. Abre el enlace del correo más reciente.",
    "temporary": "No se pudo abrir el regalo",
    "retry": "Revisa la conexión y vuelve a intentarlo desde el navegador de tu móvil. También puedes descargar el vídeo desde el correo.",
    "expire": "Este enlace privado caduca el ",
    "cc": "Subtítulos",
    "post": "CORREO DEL POLO NORTE",
    "wish": "¡Feliz Navidad!",
    "signature": "Papá Noel",
    "hello": "Hola, @:",
    "native": "Español",
    "names": {
      "Mia": "Mia",
      "Avery": "Avery",
      "Oliver": "Oliver",
      "Emma": "Emma",
      "Noah": "Noah",
      "Olivia": "Olivia",
      "Liam": "Liam"
    },
    "letters": {
      "help": "Me han contado que ayudas en casa./¿Sabes qué es lo que más me gusta?/Que cuando echas una mano,/alguien sonríe y piensa: «¡Qué bien!/Ya no tengo que hacerlo todo a solas».",
      "help_sign": "¡Qué regalo tan bonito!",
      "tidy": "¡Has guardado tus juguetes sin ayuda!/En mi taller, cada juguete tiene una/camita hasta Navidad. Me gusta pensar/que has arropado a los tuyos para/las aventuras de mañana.",
      "tidy_sign": "¡Los elfos te aplauden!",
      "brave": "Probaste algo nuevo aunque sentías/mariposas en la barriga. En mi primer/viaje en trineo, yo también las sentía./¿Y sabes qué pasó? ¡Se vinieron/de paseo conmigo!",
      "brave_sign": "¡Qué valiente!",
      "effort": "A veces un elfo pone una rueda en/un camión de juguete y se tambalea./Entonces oigo mis palabras favoritas:/«¡Otra vez!». Me llena de orgullo/que sigas intentándolo.",
      "effort_sign": "¡Sigue así!",
      "eve": "Es Nochebuena. Fuera se oyen/los cascabeles de los renos./Cuando te tapes con la manta,/cierra los ojos e imagina un trineo/que vuela sobre los tejados nevados.",
      "eve_sign": "¡Que tengas dulces sueños!",
      "turns": "Dos elfos y un tren de juguete reluciente./¿Qué podrían decirse?/«¡Primero tú y luego yo!»/La próxima vez que queráis el mismo/juguete, prueba a decirlo tú también.",
      "turns_sign": "¡A divertirse por turnos!",
      "custom": "He guardado un poquito de luz/de estrella en esta carta para ti./Cuando mires el cielo de noche,/busca una estrella que te haga sonreír./Te saludaré al pasar en mi trineo.",
      "custom_sign": "¡Un abrazo desde el Polo Norte!"
    }
  },
  "de": {
    "1": "Dein Anruf wird vorbereitet …",
    "2": "Dauert es zu lange?",
    "3": "Lade die Seite neu",
    "4": "oder öffne den Link im vorinstallierten Browser deines Handys.",
    "5": "Aktiviere JavaScript oder nutze die Downloadlinks in deiner E-Mail.",
    "7": "Geschenk nicht gefunden",
    "8": "Erneut versuchen",
    "9": "Brauchst du Hilfe? Antworte auf deine Geschenk-E-Mail.",
    "10": "Behalte diesen Link für dich.",
    "11": "✦ NORDPOL ✦",
    "12": "Wann soll es klingeln?",
    "13": "Sofort",
    "14": "10 Sek.",
    "15": "30 Sek.",
    "16": "Überraschung starten",
    "17": "Lass die Seite offen und den Ton an.",
    "18": "Vorab erstelltes KI-Video · Ohne Kamera und Mikrofon",
    "19": "▷ Nur das Video ansehen",
    "20": "Video speichern · MP4",
    "21": "Karte speichern · PDF",
    "22": "✦ NORDPOL ✦",
    "23": "Gleich klingelt es",
    "24": "Abbrechen",
    "25": "Eingehender Videoanruf",
    "26": "Weihnachtsmann",
    "27": "NORDPOL",
    "28": "Ablehnen",
    "29": "Annehmen",
    "30": "Weihnachtsmann　00:00",
    "31": "Zum Abspielen tippen",
    "32": "Zurück zur Auswahl",
    "33": "✦ POST VOM NORDPOL ✦",
    "35": "Öffne deinen Brief vom Weihnachtsmann",
    "36": "Noch einmal ansehen",
    "37": "Neuen Anruf einrichten",
    "38": "Erinnerungskarte herunterladen · PDF",
    "39": "Zurück zur Übersicht",
    "title": "Dein Anruf vom Weihnachtsmann",
    "delay": "Zeit bis zum Klingeln",
    "finish": "Auflegen",
    "video": "Ein Videogruß vom Weihnachtsmann",
    "home": "Ein Anruf für @",
    "pass": "Gib @ das Handy",
    "end": "Frohe Weihnachten, @!",
    "file": "Video nicht verfügbar. Prüfe die Verbindung und das Ablaufdatum in deiner E-Mail.",
    "missing": "Der Link könnte abgelaufen oder zurückgezogen worden sein. Öffne den Link in deiner neuesten Geschenk-E-Mail.",
    "temporary": "Dein Geschenk konnte nicht geladen werden",
    "retry": "Prüfe die Verbindung und versuche es im vorinstallierten Browser deines Handys erneut. Du kannst das Video auch über deine E-Mail herunterladen.",
    "expire": "Privater Link gültig bis ",
    "cc": "Untertitel",
    "post": "NORDPOLPOST",
    "wish": "Frohe Weihnachten!",
    "signature": "Weihnachtsmann",
    "hello": "Hallo @,",
    "native": "Deutsch",
    "names": {
      "Mia": "Mia",
      "Avery": "Avery",
      "Oliver": "Oliver",
      "Emma": "Emma",
      "Noah": "Noah",
      "Olivia": "Olivia",
      "Liam": "Liam"
    },
    "letters": {
      "help": "Ich höre, du hilfst zu Hause mit./Weißt du, was ich daran so mag?/Wenn du mit anpackst, denkt jemand:/„Wie schön! Ich muss das gar nicht/alles alleine machen.“",
      "help_sign": "Was für ein schönes Geschenk!",
      "tidy": "Du räumst dein Spielzeug selbst weg!/Bei uns hat jedes Spielzeug bis/Weihnachten einen Schlafplatz./Bestimmt hast du deins auch zugedeckt./Morgen warten neue Abenteuer!",
      "tidy_sign": "Die Wichtel jubeln dir zu!",
      "brave": "Du hast trotz Bauchkribbeln etwas/Neues gewagt. Als ich zum ersten Mal/im Schlitten saß, hatte ich auch/Schmetterlinge im Bauch. Und weißt du,/was passiert ist? Sie flogen einfach mit!",
      "brave_sign": "Das war mutig!",
      "effort": "Manchmal wackelt am Spielzeuglaster/ein Rad, das ein Wichtel angebaut hat./Dann höre ich zwei Lieblingswörter/in der Werkstatt: „Noch mal!“/Ich bin stolz, dass du dranbleibst.",
      "effort_sign": "Weiter so!",
      "eve": "Heute ist Heiligabend. Draußen/klingeln die Glöckchen der Rentiere./Kuschel dich ein, schließ die Augen/und stell dir einen Schlitten vor, der/über die verschneiten Dächer gleitet.",
      "eve_sign": "Träum schön!",
      "turns": "Zwei Wichtel, eine glänzende Eisenbahn./Was könnten sie zueinander sagen?/„Erst du, dann ich!“/Wenn ihr beide dasselbe Spielzeug wollt,/probier es mal mit diesen Worten.",
      "turns_sign": "Viel Spaß beim Abwechseln!",
      "custom": "Ich habe ein bisschen Sternenlicht/für dich in diesen Brief gelegt./Schau heute Abend zum Himmel/und such dir einen Stern aus./Ich winke dir im Vorbeifliegen zu.",
      "custom_sign": "Liebe Grüße vom Nordpol!"
    }
  },
  "ja": {
    "1": "通話の準備をしています…",
    "2": "なかなか開かないときは、",
    "3": "ページを再読み込み",
    "4": "するか、スマホ標準のブラウザでリンクを開いてください。",
    "5": "JavaScriptを有効にするか、メール内のダウンロードリンクをご利用ください。",
    "7": "ギフトが見つかりません",
    "8": "再試行",
    "9": "お困りのときはギフトのメールにご返信ください。",
    "10": "リンクは他の人に知らせないでください。",
    "11": "✦ 北極から ✦",
    "12": "いつ電話を鳴らしますか？",
    "13": "今すぐ",
    "14": "10秒後",
    "15": "30秒後",
    "16": "サプライズを始める",
    "17": "画面を開いたまま、音をオンにしてください。",
    "18": "事前に作成したAI動画です。カメラとマイクは使いません。",
    "19": "▷ 動画だけを見る",
    "20": "動画を保存 · MP4",
    "21": "カードを保存 · PDF",
    "22": "✦ 北極から ✦",
    "23": "もうすぐ電話が鳴るよ",
    "24": "キャンセル",
    "25": "ビデオ通話の着信",
    "26": "サンタクロース",
    "27": "北極",
    "28": "拒否",
    "29": "応答",
    "30": "サンタクロース　00:00",
    "31": "タップして再生",
    "32": "設定に戻る",
    "33": "✦ 北極だより ✦",
    "35": "サンタさんからの手紙を開く",
    "36": "もう一度見る",
    "37": "もう一度電話をかけてもらう",
    "38": "記念カードを保存 · PDF",
    "39": "着信のまとめへ",
    "title": "サンタさんからの特別な電話",
    "delay": "電話が鳴るまでの時間",
    "finish": "通話を終了",
    "video": "サンタさんのビデオメッセージ",
    "home": "@への電話",
    "pass": "@にスマホを渡してね",
    "end": "@、メリークリスマス！",
    "file": "動画を再生できません。通信状況とメールの有効期限をご確認ください。",
    "missing": "リンクが期限切れ、または無効になった可能性があります。最新のギフトメールのリンクをご確認ください。",
    "temporary": "ギフトを読み込めませんでした",
    "retry": "通信状況を確認し、スマホ標準のブラウザでお試しください。動画はメール内のリンクからも保存できます。",
    "expire": "このリンクの有効期限　",
    "cc": "字幕",
    "post": "北極の郵便局",
    "wish": "メリークリスマス！",
    "signature": "サンタクロース",
    "hello": "@ へ",
    "native": "日本語",
    "names": {
      "Mia": "ミア",
      "Avery": "エイブリー",
      "Oliver": "オリバー",
      "Emma": "エマ",
      "Noah": "ノア",
      "Olivia": "オリビア",
      "Liam": "リアム"
    },
    "letters": {
      "help": "おうちでお手伝いをしているんだってね。/わしがとてもうれしいのはね、/君が手を貸すと、誰かがほっとして、/「よかった！ひとりで全部/やらなくていいんだ」って思えることさ。",
      "help_sign": "すてきな贈り物だね！",
      "tidy": "ひとりでおもちゃを片づけたんだね！/わしの工房には、クリスマスまで/おもちゃが眠る場所があるんだよ。/君もきっと寝かせてあげたんだね。/明日の冒険が楽しみだね。",
      "tidy_sign": "小人たちも拍手しているよ！",
      "brave": "ドキドキしていたのに、新しいことに/挑戦したんだね。初めてそりに乗った日、/わしも胸がドキドキしていたよ。/それでどうしたと思う？/ドキドキも一緒にそりに乗せたのさ！",
      "brave_sign": "勇気を出したね！",
      "effort": "小人がおもちゃのトラックに車輪を/つけると、ぐらぐらすることがあるんだ。/すると工房に大好きな声が響くよ。/「もう一回！」ってね。/何度も挑戦する君が誇らしいよ。",
      "effort_sign": "その調子だよ！",
      "eve": "今夜はクリスマスイブ。/外でトナカイの鈴が鳴っているよ。/お布団にもぐって目を閉じたら、/雪の積もった屋根の上をすべる/そりを思い浮かべてごらん。",
      "eve_sign": "いい夢を見てね！",
      "turns": "ふたりの小人に、ぴかぴかの汽車がひとつ。/こんなとき、なんて言ったらいいかな？/「先にどうぞ、次はわたしの番！」/ふたりで同じおもちゃで遊びたくなったら、/今度この言葉を試してみてね。",
      "turns_sign": "順番に遊ぶと楽しいよ！",
      "custom": "この手紙に星の光を/少しだけ入れておいたよ。/夜空を見上げて、/お気に入りの星を見つけてね。/そりから手を振るよ。",
      "custom_sign": "北極から心をこめて"
    }
  }
}
const supported = lang=>typeof lang==='string'&&Object.prototype.hasOwnProperty.call(editions,lang)
const hint = location.hash.slice(1)
let copy = null
const select = selector=>document.querySelector(selector)
const label = (selector,value)=>{select(selector).textContent=value}
function localizeEntry(lang){
  const m=editions[lang]
  document.documentElement.lang=lang
  document.title=m.title+' | Wonderpost'
  label('#loading p',m[1])
  const help=select('#loading .loadHelp')
  help.firstChild.textContent=m[2]+' '
  help.querySelector('a').textContent=m[3]
  help.lastChild.textContent=' '+m[4]
  label('#retry',m[8])
  const contact=select('#unavailable p:last-child')
  contact.firstChild.textContent=m[9]
  contact.lastChild.textContent=m[10]
}
function localizeCall(lang){
  const m=editions[lang]
  copy=m
  const labels={
    '#home header b':11,'#home footer p':12,'[data-s="0"]':13,'[data-s="10"]':14,
    '[data-s="30"]':15,'#start':16,'#preview':19,'#downloadVideo':20,'#downloadCard':21,
    '#wait b':22,'#wait .back':24,'#ring p':25,'#ring h1':26,'#ring b':27,
    '#clock':30,'#resume':31,'#playbackHelp .back':32,'#end b':33,'#gift strong':35,
    '#again':36,'#end .back':37,'#print':38,'#closeCard':39
  }
  for(const selector of Object.keys(labels))label(selector,m[labels[selector]])
  select('#ring .back').lastChild.textContent=m[28]
  $('answer').lastChild.textContent=m[29]
  const small=select('#home footer small')
  small.firstChild.textContent=m[17]
  small.lastChild.textContent=m[18]
  document.querySelectorAll('.portrait').forEach(el=>el.alt=m[26])
  select('.options').setAttribute('aria-label',m.delay)
  $('hang').setAttribute('aria-label',m.finish)
  movie.setAttribute('aria-label',m.video)
  $('cc').setAttribute('aria-label',m.cc)
}
function addCaptions(lang,cues){
  if(!Array.isArray(cues)||!cues.length||!window.VTTCue||!movie.addTextTrack)return
  const cc=$('cc')
  try{
    const track=movie.addTextTrack('captions',copy.native,lang)
    track.mode='hidden'
    for(const [a,b,text] of cues){
      const cue=new VTTCue(a/1000,b/1000,text)
      cue.size=92
      cue.line=-5
      track.addCue(cue)
    }
    track.mode='disabled'
    cc.hidden=false
    cc.onclick=()=>{
      track.mode=track.mode==='showing'?'disabled':'showing'
      cc.setAttribute('aria-pressed',String(track.mode==='showing'))
    }
  }catch{cc.hidden=true}
}
function renderLocalized({name,scene,lang,expiresAt,cues}){
  if(!supported(lang))throw Error('Invalid gift language')
  const m=editions[lang]
  if((scene!=='custom'&&!Object.prototype.hasOwnProperty.call(m.names,name))||!m.letters[scene])
    throw Error('Invalid gift choice')
  localizeEntry(lang)
  localizeCall(lang)
  const shown=scene==='custom'?name:m.names[name]
  const lines=m.letters[scene].split('/'),closing=m.letters[scene+'_sign']
  const note=$('letter')
  note.innerHTML=letter({name:shown,lines,closing,lang})
  const svg=note.querySelector('svg')
  svg.setAttribute('role','img')
  svg.setAttribute('aria-label',Array.from(svg.querySelectorAll('text'),e=>e.textContent).join(' '))
  label('#home h1',m.home.replace('@',shown))
  label('#wait p',m.pass.replace('@',shown))
  const message=select('#end h1')
  message.textContent=m.end.replace('@',shown)
  if(lang==='ja'){
    message.textContent=shown+'、'
    message.append(document.createElement('br'),m.end.split('、')[1])
  }
  $('expires').textContent=m.expire+new Date(expiresAt).toLocaleString(lang,{
      month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
  movie.src='./video.mp4'
  addCaptions(lang,cues)
  page('home')
}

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
  $('clock').textContent=copy?copy[30]:'Santa　00:00'
  resume()
}
$('preview').onclick=()=>play(true)
$('answer').onclick=$('again').onclick=()=>play(false)
$('resume').onclick=resume
function showPlaybackHelp(){
  if($('call').hidden||!movie.paused&&!movie.error)return
  $('playbackStatus').textContent=movie.error?(copy?copy.file:'Video unavailable. Check your connection and the expiry date in your email.') : ''
  $('resume').textContent=movie.error?(copy?copy[8]:'Try again'):(copy?copy[31]:'Tap to play')
  $('playbackHelp').hidden=false
}
movie.onerror=showPlaybackHelp
movie.onplaying=()=>$('playbackHelp').hidden=true
movie.onpause=()=>{if(!movie.ended)showPlaybackHelp()}
movie.ontimeupdate=()=>$('clock').textContent=(copy?copy[30].slice(0,-2):'Santa　00:')+String(Math.floor(movie.currentTime)).padStart(2,'0')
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
  if(supported(hint)){
    const m=editions[hint]
    $('errorTitle').textContent=permanent?m[7]:m.temporary
    $('errorText').textContent=permanent?m.missing:m.retry
  }
  $('retry').hidden=permanent
  page('unavailable')
}

function renderGift({name,scene,expiresAt,lang,cues}){
  if(typeof name!=='string'||!name.trim()||name.length>24||
      typeof scene!=='string'||!Object.prototype.hasOwnProperty.call(themes,scene)||
      typeof expiresAt!=='string'||!Number.isFinite(Date.parse(expiresAt)))throw Error('Missing gift details')
  if(lang!==undefined)return renderLocalized({name,scene,lang,expiresAt,cues})
  document.documentElement.lang='en'
  document.title='A private call from Santa | Wonderpost'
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
if(supported(hint))localizeEntry(hint)
setup()
