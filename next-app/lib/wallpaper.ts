export type WallpaperStyle = 'editorial' | 'minimal'
type Photo = HTMLImageElement | HTMLCanvasElement
type Design = {
 name: string
 color: string
 style: WallpaperStyle
 position: number
 cutout: boolean
}

export function loadWallpaperPhoto(url: string) {
 return new Promise<HTMLImageElement>((resolve, reject) => {
  const photo = new Image()
  photo.crossOrigin = 'anonymous'
  photo.onload = () => resolve(photo)
  photo.onerror = () => reject(new Error('Não foi possível abrir a foto.'))
  photo.src = url
 })
}

/** Offer a cutout only for a nearly uniform background connected to the edges. */
export function removeFlatBackdrop(photo: HTMLImageElement): HTMLCanvasElement | null {
 const scale = Math.min(1, 1400 / Math.max(photo.naturalWidth, photo.naturalHeight))
 const canvas = document.createElement('canvas')
 const width = canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale))
 const height = canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale))
 const ctx = canvas.getContext('2d', {willReadFrequently: true})
 if (!ctx || width < 48 || height < 48) return null
 ctx.drawImage(photo, 0, 0, width, height)
 const pixels = ctx.getImageData(0, 0, width, height)
 const data = pixels.data
 const count = width * height
 const corners = [0, width - 1, count - width, count - 1]
 const matches = (index: number, tolerance: number) =>
  Math.hypot(data[index * 4] - data[0], data[index * 4 + 1] - data[1], data[index * 4 + 2] - data[2]) <= tolerance
 if (!corners.every(index => matches(index, 24))) return null
 const visited = new Uint8Array(count)
 const queue = new Uint32Array(count)
 let end = 0
 function add(index: number) {
  if (visited[index] || !matches(index, 33)) return
  visited[index] = 1
  queue[end++] = index
 }
 for (const index of corners) add(index)
 for (let start = 0; start < end; start++) {
  const index = queue[start]
  if (index % width > 0) add(index - 1)
  if (index % width < width - 1) add(index + 1)
  if (index >= width) add(index - width)
  if (index + width < count) add(index + width)
 }
 if (end < count * .23 || end > count * .92) return null
 let left = width, right = 0, top = height, bottom = 0
 for (let i = 0; i < count; i++) {
  if (visited[i]) { data[i * 4 + 3] = 0; continue }
  const x = i % width
  const y = Math.floor(i / width)
  left = Math.min(left, x)
  right = Math.max(right, x)
  top = Math.min(top, y)
  bottom = Math.max(bottom, y)
 }
 if (left < 2 || top < 2 || right >= width - 2 || bottom >= height - 2) return null
 ctx.putImageData(pixels, 0, 0)
 const cropped = document.createElement('canvas')
 cropped.width = right - left + 1
 cropped.height = bottom - top + 1
 cropped.getContext('2d')?.drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height)
 return cropped
}

export function paintWallpaper(canvas: HTMLCanvasElement, photo: Photo, design: Design) {
 const ctx = canvas.getContext('2d')
 if (!ctx) throw new Error('Não foi possível montar a imagem.')
 const editorial = design.style === 'editorial'
 ctx.save()
 ctx.scale(canvas.width / 1440, canvas.height / 2560)
 const backdrop = ctx.createLinearGradient(0, 0, 500, 2560)
 backdrop.addColorStop(0, editorial ? '#101014' : '#f2efec')
 backdrop.addColorStop(.45, editorial ? '#15141a' : '#f2efec')
 backdrop.addColorStop(1, editorial ? design.color : '#dad6d5')
 ctx.fillStyle = backdrop
 ctx.fillRect(0, 0, 1440, 2560)
 const centerY = (editorial ? 1500 : 1650) + design.position
 ctx.beginPath()
 ctx.arc(720, centerY - 110, editorial ? 610 : 645, 0, Math.PI * 2)
 ctx.fillStyle = design.color
 ctx.globalAlpha = editorial ? .84 : 1
 ctx.fill()
 ctx.globalAlpha = 1
 ctx.textAlign = 'center'
 const name = design.name.toLocaleUpperCase('pt-BR')
 if (editorial) {
  ctx.strokeStyle = '#ffffffa8'
  ctx.lineWidth = 2
  ctx.font = 'italic 900 318px sans-serif'
  ctx.strokeText(name, 720, centerY - 220, 1290)
 }
 const width = photo instanceof HTMLImageElement ? photo.naturalWidth : photo.width
 const height = photo instanceof HTMLImageElement ? photo.naturalHeight : photo.height
 if (design.cutout) {
  const fit = Math.min(1290 / width, 880 / height)
  ctx.shadowColor = '#0009'
  ctx.shadowBlur = 70
  ctx.shadowOffsetY = 38
  ctx.drawImage(photo, 720 - width * fit / 2, centerY - height * fit / 2, width * fit, height * fit)
  ctx.shadowColor = 'transparent'
 } else {
  const fit = Math.min(1136 / width, 788 / height)
  const w = width * fit, h = height * fit
  const x = 720 - w / 2, y = centerY - h / 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, editorial ? 22 : 34)
  ctx.clip()
  ctx.drawImage(photo, x, y, w, h)
  ctx.restore()
 }
 ctx.fillStyle = editorial ? '#fff' : '#171418'
 ctx.font = editorial ? 'italic 900 105px sans-serif' : '700 72px sans-serif'
 ctx.fillText(name, 720, editorial ? 2165 : 2250, 1240)
 ctx.font = '600 25px sans-serif'
 ctx.globalAlpha = .75
 ctx.fillText('COOLLECTS', 720, 2340)
 ctx.restore()
}
