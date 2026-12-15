import {expect,test,vi} from 'vitest'
import {readWallpaperTask,signWallpaperTask} from '../lib/wallpaper-task'
import {isWallpaperModel,kieWallpaperTask} from '../lib/wallpaper-models'

test('a consulta é vinculada à conta, à miniatura e à chave do servidor',()=>{
 const token=signWallpaperTask('test-key','owner','item','task_123')
 expect(readWallpaperTask('test-key',token,'owner','item')).toBe('task_123')
 expect(readWallpaperTask('test-key',token,'other','item')).toBeNull()
 expect(readWallpaperTask('test-key',token,'owner','other')).toBeNull()
 expect(readWallpaperTask('another-key',token,'owner','item')).toBeNull()
 expect(readWallpaperTask('test-key',token+'.extra','owner','item')).toBeNull()
})

test('a consulta expira',()=>{
 vi.useFakeTimers()
 try {
  const token=signWallpaperTask('test-key','owner','item','task_123')
  vi.advanceTimersByTime(86_400_000)
  expect(readWallpaperTask('test-key',token,'owner','item')).toBeNull()
 } finally {
  vi.useRealTimers()
 }
})

test('cada modelo recebe a foto no campo esperado e a proporção vertical',()=>{
 expect(isWallpaperModel('constructor')).toBe(false)
 expect(kieWallpaperTask('seedream','poster','photo').input).toMatchObject({image_urls:['photo'],aspect_ratio:'9:16',size:'1.5K'})
 expect(kieWallpaperTask('qwen','poster','photo').input).toMatchObject({image_url:'photo',image_size:'portrait_16_9'})
 expect(kieWallpaperTask('banana','poster','photo').input).toMatchObject({image_input:['photo'],aspect_ratio:'9:16'})
 expect(kieWallpaperTask('gpt','poster','photo').input).toMatchObject({input_urls:['photo'],aspect_ratio:'9:16'})
})
