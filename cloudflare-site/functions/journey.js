import {observe} from '../journeys.mjs'
export const onRequest=({request,env})=>observe(request,env.FUNNEL)
