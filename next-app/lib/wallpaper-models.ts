export const wallpaperStyles = {
 editorial:'Editorial',
 retro:'Retrô',
 minimal:'Minimalista',
 futuristic:'Futurista'
} as const
export const wallpaperTones = {auto:'Automático',dark:'Escuro',light:'Claro'} as const

export type WallpaperStyle = keyof typeof wallpaperStyles
export type WallpaperTone = keyof typeof wallpaperTones

export function isWallpaperStyle(value:unknown): value is WallpaperStyle {
 return typeof value==='string' && Object.hasOwn(wallpaperStyles,value)
}
export function isWallpaperTone(value:unknown): value is WallpaperTone {
 return typeof value==='string' && Object.hasOwn(wallpaperTones,value)
}

export function kieWallpaperTask(prompt:string,photo:string,callBackUrl?:string) {
 return {
  model:'nano-banana-3',
  ...(callBackUrl?{callBackUrl}:{}),
  input:{prompt,image_input:[photo],aspect_ratio:'9:16',resolution:'1K',output_format:'jpeg'}
 }
}
