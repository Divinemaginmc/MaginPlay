import { defaultState, library } from './library.js'

export const native = Boolean(window.MaginAndroid)
export const device = { installed: [], apps: null, battery: null, charging: false }
export const state = defaultState()
const key = 'magin-play:1'
try { Object.assign(state, JSON.parse(localStorage.getItem(key))) } catch { /* private mode */ }

export function save() {
  try { localStorage.setItem(key, JSON.stringify(state)) }
  catch { window.dispatchEvent(new Event('save-failed')) }
}

export function toAndroid(action, data = {}) {
  if (native) window.MaginAndroid.postMessage(JSON.stringify({ action, ...data }))
}

export const allGames = () => library(state, device.installed)
export const games = () => allGames().filter(game => !game.hidden)
export const current = () => {
  const list = games()
  return list.find(g => g.id === state.selected) || list[0]
}

export function updateGame(game, patch) {
  const edit = state.edits[game.id] ||= {}
  if (game.type === 'android') {
    // Room owns these fields so the native library and Home always agree.
    const item = device.installed.find(g => g.id === game.id)
    for (const field of ['name', 'favorite']) {
      if (field in patch && item) {
        item[field] = patch[field]
        toAndroid('edit', { pkg: game.pkg, field, value: patch[field] })
        delete patch[field]
      }
    }
  }
  Object.assign(edit, patch)
  save()
}
