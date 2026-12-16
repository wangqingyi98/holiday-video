// Construct a single deterministic 5x7 PDF on the Worker. Its illustrated
// background and font metrics are compiled from the existing letter at build
// time. Only standard gifts enter this renderer. Custom requests stop at quote.
const punctuation={'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151}
const encode=s=>new TextEncoder().encode(s)
const decimal=n=>String(Math.round(n*100)/100)
const bytes=s=>[...s].map(ch=>{
  const code=punctuation[ch]??ch.charCodeAt(0)
  if(code<32||code>255)throw Error('Unprintable glyph')
  return code
})
const join=parts=>{
  const result=new Uint8Array(parts.reduce((sum,b)=>sum+b.length,0))
  let cursor=0
  for(const b of parts){result.set(b,cursor);cursor+=b.length}
  return result
}
export function documentFor({name,lines,closing},{background,widths}){
  const image=Uint8Array.from(atob(background),c=>c.charCodeAt(0))
  const ops=['q 360 0 0 504 0 0 cm /Im1 Do Q']
  const red='0.64 0.188 0.204',green='0.086 0.286 0.247'
  function text(value,font,pt,baseline,color){
    const seq=bytes(value)
    const width=seq.reduce((n,ch)=>n+widths[font][ch],0)/1000
    const size=Math.min(pt,288/width)
    if(!Number.isFinite(size)||size<8)throw Error('Letter does not fit')
    const x=(360-width*size)/2
    const hex=seq.map(n=>n.toString(16).padStart(2,'0')).join('')
    ops.push(`BT /${font} ${decimal(size)} Tf ${color} rg ${decimal(x)} ${504-baseline/2} Td <${hex}> Tj ET`)
  }
  text('Dear '+name+',','F2',36,502,red)
  lines.forEach((line,i)=>text(line,'F1',14,568+i*39,green))
  text(closing,'F2',16,800,green)
  const stream=encode(ops.join('\n')+'\n')
  const objects=[
    encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    encode('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 504] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 7 0 R >>'),
    ...['Times-Roman','Times-Italic'].map(font=>encode(`<< /Type /Font /Subtype /Type1 /BaseFont /${font} /Encoding /WinAnsiEncoding >>`)),
    join([encode(`<< /Type /XObject /Subtype /Image /Width 1080 /Height 1512 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`),image,encode('\nendstream')]),
    join([encode(`<< /Length ${stream.length} >>\nstream\n`),stream,encode('endstream')])
  ]
  const chunks=[encode('%PDF-1.4\n')]
  let offset=chunks[0].length
  const refs=['0000000000 65535 f ']
  objects.forEach((obj,i)=>{
    refs.push(String(offset).padStart(10,'0')+' 00000 n ')
    const chunk=join([encode((i+1)+' 0 obj\n'),obj,encode('\nendobj\n')])
    offset+=chunk.length
    chunks.push(chunk)
  })
  chunks.push(encode(`xref\n0 ${refs.length}\n${refs.join('\n')}\ntrailer\n<< /Size ${refs.length} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`))
  return join(chunks)
}
