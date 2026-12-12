import { $, $$, control, icon, toast } from './ui.js'
import { state, native, device, toAndroid } from './store.js'

export const shell = $('#shell')
export const sections = ['home', 'library', 'gadgets', 'activity']
if (native) sections.push('apps')
const glyphs = ['house', 'library', 'layout-grid', 'chart-no-axes-column', 'grid-3x3']
export const page = () => shell.dataset.page
export const full = () => native ? device.immersive : !!document.fullscreenElement

export function renderHeader() {
  $('nav').innerHTML = sections.map((id, i) => `<button data-action="page" data-id="${id}">${icon(glyphs[i])}<span>${id[0].toUpperCase() + id.slice(1)}</span></button>`).join('')
  $('#actions').innerHTML = `
    ${control('search', 'search', 'Search games')}
    ${control('notifications', 'bell', 'Notifications')}
    ${control('settings', 'settings', 'Settings')}
    <span class="separator"></span>
    <button data-action="profile" aria-label="Player profile" class="avatar"><img alt="" src="art/${state.profile.avatar}.webp"></button>`
  refreshHeader()
}
export function refreshHeader() {
  for (const tab of $$('nav button')) {
    if (tab.dataset.id === page()) tab.setAttribute('aria-current', 'page')
    else tab.removeAttribute('aria-current')
  }
  $('#actions [data-action=notifications]').classList.toggle('dot', !state.readWelcome || state.notices.some(n => !n.read))
  $('.avatar img').src = `art/${state.profile.avatar}.webp`
}

export function renderStatus() {
  const time = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: !state.settings.clock24 })
  const { battery, charging } = device
  $('#system').innerHTML = `
    ${native ? `<button data-action="apps" class="drawer-link">${icon('grid-3x3')} Apps</button><span class="separator"></span>` : ''}
    <time>${time}</time><span class="separator"></span>
    ${icon(navigator.onLine ? 'wifi' : 'wifi-off')}
    ${battery !== null ? `<span class="power">${icon(charging ? 'battery-charging' : 'battery-full')}${battery}%</span>` : ''}`
  $('.avatar').classList.toggle('offline', !navigator.onLine)
}
export function renderHints() {
  const home = page() === 'home'
  $('#hints').innerHTML = `
    <span class="arrow-pair"><kbd>${icon('arrow-left')}</kbd><kbd>${icon('arrow-right')}</kbd>Navigate</span>
    ${home ? `<button data-action="details"><kbd>X</kbd>Details</button>` : `<button data-action="page" data-id="home"><kbd>Esc</kbd>Back</button>`}
    <button data-action="${home ? 'launch' : 'search'}"><kbd>${home ? icon('corner-down-left') : '/'}</kbd>${home ? 'Play' : 'Search'}</button>
    <span class="separator"></span>
    ${control('full', full() ? 'minimize' : 'maximize', full() ? 'Exit fullscreen' : 'Fullscreen')}`
}
export async function toggleFull() {
  if (native) return toAndroid('immersive', { value: !device.immersive })
  try {
    if (full()) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { toast('Fullscreen is unavailable in this window.', 'info') }
}

export function applySettings() {
  const root = document.documentElement
  const { settings } = state
  root.style.setProperty('--accent', settings.accent || device.theme?.colors.accent || '#ff572d')
  root.classList.toggle('still', !!settings.still || matchMedia('(prefers-reduced-motion: reduce)').matches)
  root.classList.toggle('android', native)
  root.classList.toggle('light-accent', ['#bfff47', '#4ee3cc', '#a087ff'].includes(root.style.getPropertyValue('--accent')))
}

export function initShell() {
  applySettings()
  renderHeader()
  renderStatus()
  fetch('theme.json').then(response => response.json()).then(theme => {
    device.theme = theme
    const style = document.documentElement.style
    style.setProperty('--base', theme.colors.surface)
    style.setProperty('--land-cols', theme.landscape.columns)
    style.setProperty('--port-cols', theme.portrait.columns)
    applySettings()
  }).catch(() => { /* CSS defaults work without a theme file */ })
  if (!native && navigator.getBattery) {
    navigator.getBattery().then(power => {
      function update() {
        device.battery = Math.round(power.level * 100)
        device.charging = power.charging && device.battery < 100
        renderStatus()
      }
      power.addEventListener('levelchange', update)
      power.addEventListener('chargingchange', update)
      update()
    }).catch(() => {})
  }
  window.addEventListener('online', renderStatus)
  window.addEventListener('offline', renderStatus)
  document.addEventListener('fullscreenchange', renderHints)
  setInterval(renderStatus, 15000)
}
