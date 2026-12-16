import {letter} from './letter.mjs'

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

export function compose(order){
  if(!['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam'].includes(order.name)) throw Error('Unknown name or scene.')
  return composeCustom(order)
}

export function composeCustom({name,moment,note='',christmasEve=false}){
  if(typeof name!=='string'||name.length>14||!/^\p{L}+(?:['’ -]\p{L}+)*$/u.test(name)) throw Error('Enter a first name using up to 14 letters.')
  if(
     typeof moment!=='string'||!Object.hasOwn(themes,moment)) throw Error('Unknown name or scene.')
  if(moment==='eve'&&christmasEve!==true) throw Error('Confirm the family will play this on December 24.')
  const theme=themes[moment]
  const quote=quoteLines(note)
  const lines=quote.length ? ['A note from home says,',...quote,...theme.reply] : [...theme.lines]
  return {name,lines,closing:theme.sign+', '+name+'!'}
}

export function renderGift(order){
  return letter(compose(order))
}
