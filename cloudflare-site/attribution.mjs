export const entries=['call','certificate','home','mia','avery','compare']
const sources=['pinterest','search','social','other','direct','google','googleapp','gmail','yahoo','bing','chatgpt','claude',
  'copilot','perplexity','gemini','x','pin1','pin2','pin3','pin4','pin5','pin6']
export const validVisit=v=>entries.includes(v?.entry)&&sources.includes(v?.source)
const ensure=db=>db.prepare('CREATE TABLE IF NOT EXISTS wp_visit(ref TEXT PRIMARY KEY,entry TEXT NOT NULL,source TEXT NOT NULL,created INTEGER NOT NULL)').run()

// Optional reporting cannot make a valid payment session fail.
export async function tagCheckout(db,ref,visit) {
  if(!validVisit(visit))return
  try{
    await ensure(db)
    await db.prepare("DELETE FROM wp_visit WHERE created<unixepoch()-2592000").run()
    await db.prepare("INSERT OR IGNORE INTO wp_visit VALUES (?,?,?,unixepoch())")
      .bind(ref,visit.entry,visit.source).run()
  }catch{console.warn('Attribution unavailable')}
}

// Only verified payments count. Never trust a client-side success page.
export async function orderMetrics(db){
  await ensure(db)
  const {results}=await db.prepare(`
    SELECT date(v.created,'unixepoch') day,v.entry,v.source,s.plan,
      count(*) sessions,coalesce(sum(s.state='paid_review'),0) paid,coalesce(sum(s.state='refunded'),0) refunded
    FROM wp_visit v LEFT JOIN wp_sales s ON v.ref=s.ref
    WHERE date(v.created,'unixepoch')>=date('now','-29 days')
    GROUP BY 1,2,3,4`).all()
  return results.flatMap(({day,entry,source,plan,sessions,paid,refunded})=>
    Object.entries({checkout:sessions,paid,refunded,usd_cents:paid*({single:499,family:799}[plan]||0)})
      .map(([event,hits])=>({day,entry,source,event,hits})))
}
