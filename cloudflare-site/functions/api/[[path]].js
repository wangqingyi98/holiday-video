import {pay} from '../../payments.mjs'
export async function onRequest({request,env}){
  try{return await pay(request,env)}
  catch{return Response.json({error:'Unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
}
