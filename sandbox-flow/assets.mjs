import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createRequire} from 'node:module'
import manifest from '../fulfillment/v2-manifest.json' with {type:'json'}

export const demoHashes={
  Mia:'1b82ff1d2d196efd7c82d97a247058ce923262a7991f9baab0f87bd735295ebf',
  Avery:'c0d30e6e41ea29c545f0d1653a03d0fb3a9dbaae160b86b168fb667014f2c499'
}
export function stockFor(reviewDir){
  return ({name,moment})=>{
    const choice=name+'-'+moment
    if(!Object.hasOwn(manifest,choice))return null
    if(reviewDir){
      const video=readFileSync(join(reviewDir,choice,'video.mp4'))
      return {video,hash:manifest[choice]['video.mp4'],sample:false}
    }
    // Only explicit demo inventory. A missing name never falls back to another child.
    if(!Object.hasOwn(demoHashes,name))return null
    const video=readFileSync(new URL('../cloudflare-site/public/'+name.toLowerCase()+'.mp4',import.meta.url))
    return {video,hash:demoHashes[name],sample:true}
  }
}
export async function printer(){
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
  async function render(svg){
    const tab=await browser.newPage()
    try{
      await tab.route('**/*',route=>route.abort())
      await tab.setContent('<meta charset="utf-8"><style>@page{size:5in 7in;margin:0}body{margin:0}svg{display:block;width:5in;height:7in}</style>'+svg)
      await tab.evaluate(async()=>{
        await document.fonts.ready
        for(const t of document.querySelectorAll('text')){
          const width=t.getComputedTextLength()
          if(width>590)t.setAttribute('font-size',Math.floor(+t.getAttribute('font-size')*590/width))
          const b=t.getBBox()
          if(b.x<32||b.x+b.width>688||b.y+b.height>975||Number(t.getAttribute('font-size'))<16)
            throw Error('Check letter layout')
        }
      })
      const pdf=await tab.pdf({printBackground:true,preferCSSPageSize:true})
      const bytes=pdf.toString('latin1')
      if(bytes.match(/\/MediaBox/g)?.length!==1||!bytes.includes('/MediaBox [0 0 360 504]'))
        throw Error('Check page size')
      return pdf
    }finally{await tab.close()}
  }
  return {render,close:()=>browser.close()}
}
