export const WALLPAPER_MODELS = {
 seedream: {label:'Seedream 5.5 · 1.5K', credits:'5,04'},
 qwen: {label:'Qwen Image Edit · 576 × 1024', credits:'2'},
 banana: {label:'Nano Banana 3 · 1K', credits:'4'},
 gpt: {label:'GPT Image 2.6 Economy · 1K', credits:'5'}
} as const

export type WallpaperModel = keyof typeof WALLPAPER_MODELS

export function isWallpaperModel(value: unknown): value is WallpaperModel {
 return typeof value === 'string' && Object.hasOwn(WALLPAPER_MODELS, value)
}

export function kieWallpaperTask(model: WallpaperModel, prompt: string, photo: string) {
 const vertical = {prompt, aspect_ratio:'9:16'}
 switch (model) {
  case 'seedream':
   return {model:'seedream/5-5-image-to-image', input:{...vertical,image_urls:[photo],size:'1.5K',output_format:'jpeg'}}
  case 'qwen':
   return {model:'qwen/image-edit',input:{prompt,image_url:photo,image_size:'portrait_16_9',output_format:'png',enable_safety_checker:true}}
  case 'banana':
   return {model:'nano-banana-3',input:{...vertical,image_input:[photo],resolution:'1K',output_format:'jpeg'}}
  case 'gpt':
   return {model:'gpt-image-2-6/economy-image-to-image',input:{...vertical,input_urls:[photo],background:'opaque',output_format:'png'}}
 }
}
