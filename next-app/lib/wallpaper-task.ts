import {createHmac, timingSafeEqual} from 'node:crypto'

function signature(secret: string, data: string) {
 return createHmac('sha256',secret).update('coollects-wallpaper:'+data).digest('base64url')
}

export function signWallpaperTask(secret: string, userId: string, itemId: string, taskId: string) {
 const data = Buffer.from(JSON.stringify({userId,itemId,taskId,expiry:Date.now()+86_400_000})).toString('base64url')
 return data+'.'+signature(secret,data)
}

export function readWallpaperTask(secret: string, token: string, userId: string, itemId: string): string | null {
 const [data, mac, extra] = token.split('.')
 if (!data || !mac || extra !== undefined || token.length > 850) return null
 const expected = signature(secret,data)
 if (mac.length !== expected.length || !/^[\w-]+$/.test(mac) || !timingSafeEqual(Buffer.from(mac),Buffer.from(expected))) return null
 try {
  const task = JSON.parse(Buffer.from(data,'base64url').toString())
  if (task.userId!==userId || task.itemId!==itemId || task.expiry<=Date.now() || typeof task.taskId!=='string') return null
  return task.taskId
 } catch {
  return null
 }
}
