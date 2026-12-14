import {getBrowserClient} from '@/lib/supabase/client'
let leaders:Set<string>|null=null
let pending:Promise<Set<string>>|null=null
/** One all-time leaderboard read per browser session, shared by every avatar. */
export function loadCommunityLeaders():Promise<Set<string>>{
 if(leaders)return Promise.resolve(leaders)
 if(pending)return pending
 pending=(async()=>{
  const db=getBrowserClient();if(!db)return new Set<string>()
  const {data,error}=await db.rpc('get_community_rankings',{p_category:'top_collectors',p_period_type:'all',p_limit:100})
  if(error)throw error
  leaders=new Set(((data||[]) as {subject_id:string;position:number}[]).filter(row=>row.position===1).map(row=>row.subject_id))
  return leaders
 })().catch(()=>new Set<string>()).finally(()=>{pending=null})
 return pending
}
