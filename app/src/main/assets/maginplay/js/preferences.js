import { $, $$, panel, icon, control, button, esc, modal, closePanel, toast } from './ui.js'
import { native, state, device, save, toAndroid } from './store.js'
import { applySettings, full, refreshHeader, renderStatus } from './shell.js'
import { arcade } from './library.js'

const accents = { Ember: '#ff572d', Lime: '#bfff47', Lagoon: '#4ee3cc', Azure: '#4589ff', Iris: '#a087ff', Rose: '#fc477c' }
const actionRow = (action, glyph, title, value = '', id = '') => `<button class="setting" data-action="${action}" data-id="${esc(id)}">${icon(glyph)}<span>${esc(title)}</span><small>${esc(value)}</small>${icon('chevron-right')}</button>`
const toggleRow = (key, glyph, title, active) => `<button class="setting" role="switch" aria-checked="${!!active}" data-pref="${key}">${icon(glyph)}<span>${title}</span><i class="switch"></i></button>`

export function settingsPanel() {
  const prefs = state.settings
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
  const scroll = panel.classList.contains('settings') ? panel.scrollTop : 0
  modal('Settings', `
    ${native ? `<h3>Android</h3>
      ${actionRow('home-settings', 'house', 'Default home app', device.defaultHome ? 'Magin-play' : 'Set up')}
      <label class="setting">${icon('smartphone')}<span>Orientation</span>
        <select aria-label="Screen orientation" id="orientation">${['Auto', 'Portrait', 'Landscape'].map(mode => `<option ${device.orientation === mode ? 'selected' : ''}>${mode}</option>`).join('')}</select></label>
      ${toggleRow('keep', 'sun', 'Keep screen on', device.keep)}
      ${actionRow('usage-settings', 'activity', 'Usage access', device.usage ? 'Enabled' : 'Off')}
      ${actionRow('classic', 'library', 'Classic library manager')}` : ''}
    <h3>Appearance</h3>
    <div class="swatches">${Object.entries(accents).map(([label, value]) => `<button aria-label="${label}" title="${label}" aria-pressed="${value === accent}" data-color="${value}" style="--color:${value}">${icon('check')}</button>`).join('')}</div>
    ${actionRow('full', full() ? 'minimize' : 'maximize', full() ? 'Exit fullscreen' : 'Fullscreen')}
    ${toggleRow('still', 'layers', 'Reduce motion', prefs.still)}
    ${toggleRow('clock24', 'clock-3', '24-hour clock', prefs.clock24)}
    <h3>Play</h3>
    ${toggleRow('sound', 'volume-2', 'Arcade sound effects', prefs.sound !== false)}
    ${toggleRow('meter', 'gauge', 'Show frame rate', prefs.meter)}
    ${actionRow('hidden', 'eye-off', 'Hidden games')}
    ${actionRow('help', 'gamepad-2', 'Controls')}
    <p class="fine-print">Magin-play · Local library · Built on OpenArcade</p>`, 'settings')
  panel.scrollTop = scroll
  for (const color of $$('[data-color]')) color.onclick = () => {
    prefs.accent = color.dataset.color
    save()
    applySettings()
    for (const other of $$('[data-color]')) other.setAttribute('aria-pressed', other === color)
  }
  if (native) $('#orientation').onchange = e => toAndroid('orientation', { value: e.target.value })
}

export function togglePreference(key) {
  if (key === 'keep') return toAndroid('keep', { value: !device.keep })
  const prefs = state.settings
  prefs[key] = key === 'sound' ? prefs.sound === false : !prefs[key]
  save()
  applySettings()
  renderStatus()
  for (const el of $$(`[data-pref="${key}"]`)) el.setAttribute('aria-checked', prefs[key])
}

export function notifications() {
  const notices = state.notices.map(notice => `<button data-action="${notice.action}" class="notice"><span class="notice-glyph">${icon(notice.icon)}</span><span><b>${esc(notice.heading)}</b><small>${esc(notice.body)}</small></span>${icon('chevron-right')}</button>`).join('')
  modal('Notifications', `<div class="notices">
    ${notices}
    ${native && !device.defaultHome ? `<button class="notice" data-action="home-settings"><span class="notice-glyph">${icon('house')}</span><span><b>Make Magin-play your home</b><small>Choose your default home app in Android settings.</small></span>${icon('chevron-right')}</button>` : ''}
    <button class="notice" data-action="page" data-id="library"><span class="notice-glyph">${icon('gamepad-2')}</span><span><b>Arcade ready</b><small>Eight original mini-games are included. Play offline and earn a trophy in each one.</small></span>${icon('chevron-right')}</button>
    <button class="notice" data-action="help"><span class="notice-glyph">${icon('keyboard')}</span><span><b>Play your way</b><small>Explore touch, keyboard and gamepad controls.</small></span>${icon('chevron-right')}</button>
  </div>`)
  state.readWelcome = true
  state.notices.forEach(n => { n.read = true })
  save()
  refreshHeader()
}

export function notify(icon, heading, body, action = 'activity') {
  state.notices.unshift({ icon, heading, body, action })
  state.notices = state.notices.slice(0, 10)
  save()
  refreshHeader()
  toast(heading, icon)
}

export function profile(done) {
  let avatar = state.profile.avatar
  const choices = [['profile', 'Player'], ...arcade.map(g => [`${g.id}-card`, g.name])]
  modal('Player profile', `
    <form id="profile-form">
      <img class="profile-preview" src="art/${avatar}.webp" alt="">
      <div class="portrait-choices">${choices.map(([file, title]) => `<button type="button" data-avatar="${file}" aria-label="${title}" aria-pressed="${avatar === file}"><img src="art/${file}.webp" alt=""></button>`).join('')}</div>
      <label>Player name<input value="${esc(state.profile.name)}" maxlength="22" required name="player" autocomplete="off"></label>
      <div class="end-buttons">${button('page', 'Activity', 'activity', 'activity')}<button class="primary btn" type="submit">Save profile</button></div>
    </form>`)
  for (const el of $$('[data-avatar]')) el.onclick = () => {
    avatar = el.dataset.avatar
    $('.profile-preview').src = `art/${avatar}.webp`
    for (const other of $$('[data-avatar]')) other.setAttribute('aria-pressed', other === el)
  }
  $('#profile-form').onsubmit = e => {
    e.preventDefault()
    const name = e.target.elements.player.value.trim()
    if (!name) return toast('Choose a player name.', 'user-round')
    state.profile = { name, avatar }
    save()
    closePanel()
    refreshHeader()
    done()
    toast('Profile saved')
  }
}

export function controls() {
  modal('Controls', `
    <p class="description">Swipe the main artwork or tap a cover to change games. Tap the selected cover again to play. Touch and hold for details.${native ? ' Swipe up to see your apps.' : ''}</p>
    <div class="control-rows">${[
      ['Navigate', 'Arrows', 'D-pad'], ['Play / select', 'Enter', 'A'], ['Back / pause', 'Esc', 'B'],
      ['Game details', 'X', 'X'], ['Search', '/', 'Y'], ['Switch tabs', 'Q / E', 'LB / RB'], ['Fullscreen', 'F', '']
    ].map(([label, key, pad]) => `<div><span>${label}</span><kbd>${key}</kbd><b>${pad}</b></div>`).join('')}</div>
    ${button('gadget', 'Test controls', 'gamepad-2', 'controller')}`)
}
