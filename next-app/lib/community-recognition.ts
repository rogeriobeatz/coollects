import {getBrowserClient} from '@/lib/supabase/client'
let leaders:Map<string,number>|null=null
let pending:Promise<Map<string,number>>|null=null
/** One all-time leaderboard read per browser session, shared by every avatar. */
export function loadCommunityLeaders():Promise<Map<string,number>>{
 if(leaders)return Promise.resolve(leaders)
 if(pending)return pending
 pending=(async()=>{
  const db=getBrowserClient();if(!db)return new Map<string,number>()
  const {data,error}=await db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'all',p_limit:3})
  if(error)throw error
  leaders=new Map<string,number>(((data||[]) as {subject_id:string;position:number;score:number}[]).filter(row=>row.position>=1&&row.position<=3&&row.score>0).map(row=>[row.subject_id,row.position] as const))
  return leaders
 })().catch(()=>new Map<string,number>()).finally(()=>{pending=null})
 return pending
}
