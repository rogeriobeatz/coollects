export function milestones(items:number,followers:number,likes:number){
 const badges:string[]=[]
 if(items>0)badges.push(items>=100?'100 peças públicas':items>=25?'25 peças públicas':items>=5?'5 peças públicas':'Primeira peça pública')
 if(followers>0)badges.push(followers>=10?'Comunidade em crescimento':'Primeiro seguidor')
 if(likes>0)badges.push(likes>=10?'10 curtidas recebidas':'Primeira curtida')
 return badges
}
export function ranked<T extends {score:number}>(rows:T[]){
 return rows.filter(row=>Number.isFinite(Number(row.score))&&Number(row.score)>0)
}
