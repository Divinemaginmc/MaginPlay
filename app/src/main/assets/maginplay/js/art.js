import { esc, icon } from './ui.js'
export const photos = new Map()

export function artURL(game, size = 'card') {
  const custom = photos.get(`${game.id}:${size}`) || photos.get(`${game.id}:card`)
  if (custom) return custom
  if (game.type === 'arcade') return `art/${game.id}${size === 'card' ? '-card' : ''}.webp`
  return ''
}

export function gameIcon(game) {
  return game.icon ? `<img class="app-icon" src="${esc(game.icon)}" alt="" loading="lazy">` : icon('gamepad-2')
}

export function backdrop(game) {
  const url = artURL(game, 'hero')
  return url ? `<img class="wallpaper" src="${esc(url)}" alt="" style="--focus:${game.focus || 60}%">`
    : `<div class="wallpaper placeholder" style="--tint:${game.color || '#543a8a'}">${gameIcon(game)}</div>`
}

export function wordmark(game) {
  if (game.type !== 'arcade' || game.name !== game.original) return `<span class="title-text">${esc(game.name)}</span>`
  return `<img class="logo-${game.id}" src="art/${game.id}-logo.webp" alt="${esc(game.name)}">`
}

export function cover(game) {
  const url = artURL(game)
  return `<span class="cover ${url ? '' : 'placeholder'}" style="--tint:${game.color || '#543a8a'};--focus:${game.focus || 55}%">
    ${url ? `<img class="cover-img" src="${esc(url)}" alt="" loading="lazy">` : gameIcon(game)}
    <span class="cover-logo">${wordmark(game)}</span>
  </span>`
}

// Keep user photos out of synchronous preferences. Re-encode the raster instead
// of saving the original (potentially enormous) file or a temporary content URI.
let database
function openPhotos() {
  if (!database) database = new Promise((resolve, reject) => {
    const request = indexedDB.open('magin-art', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('photos')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  return database
}
function usePhoto(key, blob) {
  if (photos.has(key)) URL.revokeObjectURL(photos.get(key))
  if (blob) photos.set(key, URL.createObjectURL(blob))
  else photos.delete(key)
}
export async function restorePhotos() {
  const db = await openPhotos()
  return new Promise((resolve, reject) => {
    const cursor = db.transaction('photos').objectStore('photos').openCursor()
    cursor.onerror = () => reject(cursor.error)
    cursor.onsuccess = () => {
      const item = cursor.result
      if (!item) return resolve(photos.size)
      usePhoto(item.key, item.value)
      item.continue()
    }
  })
}
export async function savePhotos(id, edits) {
  if (!Object.keys(edits).length) return
  const db = await openPhotos()
  await new Promise((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    const store = tx.objectStore('photos')
    for (const [size, blob] of Object.entries(edits)) {
      if (blob) store.put(blob, `${id}:${size}`)
      else store.delete(`${id}:${size}`)
    }
    tx.oncomplete = resolve
    tx.onabort = () => reject(tx.error)
  })
  for (const [size, blob] of Object.entries(edits)) usePhoto(`${id}:${size}`, blob)
}
export async function resizePhoto(file, max) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16000000) {
    throw new Error('Choose a JPG, PNG or WebP under 16 MB.')
  }
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const factor = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * factor))
  canvas.height = Math.max(1, Math.round(bitmap.height * factor))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('Could not read the image.'))
  }, 'image/webp', .86))
}
