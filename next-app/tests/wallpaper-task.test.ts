import {expect,test} from 'vitest'
import {isWallpaperStyle,isWallpaperTone,kieWallpaperTask} from '../lib/wallpaper-models'
import {wallpaperPrompt} from '../lib/wallpaper-prompt'

test('o único modelo usa a foto e proporção vertical e recebe callback',()=>{
 expect(kieWallpaperTask('poster','photo','https://example.com/callback')).toEqual({
  model:'nano-banana-3',callBackUrl:'https://example.com/callback',
  input:{prompt:'poster',image_input:['photo'],aspect_ratio:'9:16',resolution:'1K',output_format:'jpeg'}
 })
})
test('valida as opções e incorpora escolhas ao briefing sem campos livres',()=>{
 expect(isWallpaperStyle('constructor')).toBe(false)
 expect(isWallpaperTone('fluorescente')).toBe(false)
 const prompt=wallpaperPrompt({name:'RX-7',brand:'Mini GT'},'retro','dark')
 expect(prompt).toContain('pôster automotivo vintage')
 expect(prompt).toContain('Use fundo escuro')
 expect(prompt).toContain('"marcaDaMiniatura":"Mini GT"')
})
