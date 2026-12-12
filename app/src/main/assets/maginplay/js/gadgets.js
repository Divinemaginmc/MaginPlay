import { $, $$, view, panel, button, icon, esc, modal, control } from './ui.js'
import { state, games, device, save } from './store.js'
import { cover } from './art.js'
import { row } from './pages.js'
import { notify } from './preferences.js'
import { ambient, playing, tone, volume } from './audio.js'

const descriptions = {
  timer: ['Session timer', 'Set a break reminder', 'timer', '#ff784b'],
  shuffle: ['Game shuffle', 'Pick a random game', 'shuffle', '#9f8aff'],
  controller: ['Input lab', 'Test your controls', 'gamepad-2', '#54baff'],
  sound: ['Soundscapes', 'Mix in ambient audio', 'audio-lines', '#50d6b0'],
  reaction: ['Reaction test', 'Check your reflexes', 'zap', '#ffce61'],
  notes: ['Play journal', 'View your session notes', 'notebook-pen', '#f88baf'],
  board: ['Scoreboard', 'Track a local match', 'trophy', '#ff8255'],
  device: ['Device monitor', 'Check display and power', 'gauge', '#8ea8ff']
}

function illustration(id, glyph) {
  switch (id) {
    case 'shuffle': return `<span class="fanned">${['neon', 'overdrive', 'ronin'].map(game => `<img loading="lazy" alt="" src="art/${game}-card.webp">`).join('')}</span>`
    case 'timer': return `<span class="dial"><b class="timer-value">${clockText()}</b></span>`
    case 'sound': return soundBars()
    case 'board': return `<span class="digits">${(state.board || [0, 0]).map(n => `<b>${n}</b>`).join('')}</span>`
    default: return icon(glyph)
  }
}
export function renderGadgets() {
  view.innerHTML = `<div class="page gadgets-page"><div class="page-heading">
    <h1>Gadgets</h1>${button('help', 'Controls', 'keyboard')}
    </div><div class="gadget-list">${Object.entries(descriptions).map(([id, [title, text, glyph, tint]]) => `
      <button class="gadget" data-action="gadget" data-id="${id}" style="--tint:${tint}">
        <span class="preview">${illustration(id, glyph)}</span>
        <span class="gadget-title">${title}${icon('arrow-up-right')}</span>
        <small>${text}</small>
      </button>`).join('')}</div></div>`
}
export function gadget(id) {
  const [title] = descriptions[id]
  const renderers = { timer, shuffle, controller, sound, reaction, notes, board, device: monitor }
  renderers[id](title)
}

// Deadline-based countdown: survives backgrounding, rotation and process restarts.
const remaining = () => state.timer?.end ? Math.max(0, state.timer.end - Date.now()) : (state.timer?.left ?? 1500000)
function clockText() {
  const seconds = Math.ceil(remaining() / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
let ticker
export function syncTimer() {
  clearTimeout(ticker)
  const pill = $('#running-timer')
  if (state.timer?.end && !remaining()) {
    state.timer = null
    notify('timer', 'Session complete', 'Time for a break.', 'timer')
    tone(600, .3)
    tone(800, .3, .14)
    if (panel.open && $('.clockface')) gadget('timer')
  }
  if (state.timer?.end) ticker = setTimeout(syncTimer, 1000)
  pill.hidden = !state.timer
  for (const node of $$('.timer-value')) node.textContent = clockText()
}
function timer(title) {
  const countdown = state.timer
  const active = countdown?.end
  modal(title, `<div class="clockface timer-value">${clockText()}</div>
    ${countdown ? `<div class="center-buttons">${button('clock-reset', 'Reset', 'rotate-ccw')}${button('clock-toggle', active ? 'Pause' : 'Resume', active ? 'pause' : 'play', '', 'primary')}</div>` : `
    <form id="timer-form">
      <div class="center-buttons">${[5, 15, 25, 60].map(n => `<button class="chip" type="button" data-mins="${n}">${n}m</button>`).join('')}</div>
      <label>Minutes<input type="number" name="mins" min="1" max="240" value="25" required></label>
      <button type="submit" class="primary btn">${icon('play')} Start timer</button>
    </form>`}
    <p class="fine-print">The reminder appears in Magin-play. If you leave, you’ll see it when you return.</p>`)
  const reset = value => {
    state.timer = value
    save()
    syncTimer()
    timer(title)
  }
  if (countdown) {
    $('[data-action=clock-reset]').onclick = () => reset(null)
    $('[data-action=clock-toggle]').onclick = () => reset(active ? { left: remaining() } : { end: Date.now() + remaining() })
  } else {
    const field = $('#timer-form').elements.mins
    const update = () => { $('.clockface').textContent = `${String(Math.max(0, Math.min(240, +field.value))).padStart(2, '0')}:00` }
    field.oninput = update
    for (const el of $$('[data-mins]')) el.onclick = () => { field.value = el.dataset.mins; update() }
    $('#timer-form').onsubmit = e => { e.preventDefault(); reset({ end: Date.now() + Number(field.value) * 60000 }) }
  }
}

let lastPick
function shuffle(title) {
  const list = games()
  if (list.length > 1 && list.some(g => g.id === lastPick)) list.splice(list.findIndex(g => g.id === lastPick), 1)
  const choice = list[Math.floor(Math.random() * list.length)]
  if (!choice) return modal(title, `<p class="description">Add a game to start shuffling.</p>${button('add', 'Add game', 'plus')}`)
  lastPick = choice.id
  modal(title, `<div class="shuffle-art">${cover(choice)}</div><div class="center-buttons">${button('gadget', 'Shuffle', 'shuffle', 'shuffle')}${button('launch', 'Play now', 'play', choice.id, 'primary')}</div>`)
}
function notes(title) {
  const items = games().sort((a, b) => Number(!!b.note) - Number(!!a.note))
  modal(title, `<p class="description">Choose a game to write or share a note.</p>
  <div class="matches">${items.map(g => row(g, 'note', 'pencil', g.note || 'No note yet')).join('')}</div>`)
}
function soundBars() {
  return `<span class="sound-bars">${[14,25,48,35,23,54,82,61,24,44,74,95,58,35,50,29,20,36,23,13].map(h => `<i style="height:${h}%"></i>`).join('')}</span>`
}
function sound(title) {
  const names = { rain: ['cloud-rain', 'Soft rain'], sea: ['waves', 'Ocean'], drift: ['moon', 'Deep space'] }
  modal(title, `${soundBars()}<div class="mixes">${Object.entries(names).map(([id, [glyph, label]]) => `<button class="setting" data-track="${id}" aria-pressed="${playing === id}">${icon(glyph)}<span>${label}</span>${icon(playing === id ? 'pause' : 'play')}</button>`).join('')}</div>
    <label class="volume">${icon('volume-2')}<input aria-label="Ambient volume" type="range" min="0" max="100" value="${state.settings.volume ?? 45}"></label>`)
  for (const el of $$('[data-track]')) el.onclick = () => {
    ambient(el.dataset.track)
    $('#audio-chip').hidden = !playing
    sound(title)
  }
  $('.volume input').oninput = e => { state.settings.volume = +e.target.value; volume(state.settings.volume); save() }
}
function board(title) {
  const players = state.board ||= [0, 0]
  modal(title, `<div class="scoreboard">${players.map((score, i) => `<section><h3>Player ${i + 1}</h3><b>${score}</b><div class="center-buttons">
    ${control('dec', 'minus', `Remove point from player ${i + 1}`, i + 1, 'soft')}${control('inc', 'plus', `Point for player ${i + 1}`, i + 1, 'primary')}
  </div></section>`).join('')}</div>${button('reset-score', 'Reset scores', 'rotate-ccw')}`)
  for (const el of $$('.scoreboard button')) el.onclick = () => {
    const i = el.dataset.id - 1
    players[i] = Math.max(0, Math.min(999, players[i] + (el.dataset.action === 'inc' ? 1 : -1)))
    save()
    $$('.scoreboard b')[i].textContent = players[i]
    if ($('.gadget-list')) renderGadgets()
  }
  $('[data-action=reset-score]').onclick = () => {
    state.board = [0, 0]
    save()
    board(title)
    if ($('.gadget-list')) renderGadgets()
  }
}
function reaction(title) {
  let wait, greenAt
  modal(title, `<p class="description">When the pad turns green, tap as fast as you can.</p>
    <button id="react" autofocus>Tap to start</button><p class="description" id="reaction-best"></p>`, '', () => clearTimeout(wait))
  const target = $('#react')
  function best() { $('#reaction-best').textContent = state.reaction ? `Personal best · ${state.reaction} ms` : 'No attempts yet' }
  best()
  target.onclick = () => {
    if (!wait) {
      target.textContent = 'Wait for green…'
      wait = setTimeout(() => {
        target.classList.add('ready')
        target.textContent = 'Tap!'
        greenAt = performance.now()
      }, 1400 + Math.random() * 3100)
    } else {
      clearTimeout(wait)
      target.classList.remove('ready')
      if (greenAt) {
        const ms = Math.round(performance.now() - greenAt)
        state.reaction = Math.min(ms, state.reaction || Infinity)
        save()
        target.textContent = `${ms} ms · Retry`
        best()
      } else target.textContent = 'Too soon · Retry'
      greenAt = wait = null
    }
  }
}

function controller(title) {
  const keys = ['A','B','X','Y','LB','RB','LT','RT','View','Start','LS','RS','↑','↓','←','→']
  const pressed = event => { $('#last-key').textContent = event.code || event.key }
  window.addEventListener('keydown', pressed)
  modal(title, `<p class="description" id="pad-name">Connect a controller and press a button.</p>
    <div class="pad-buttons">${keys.map((key, i) => `<b data-pad="${i}">${key}</b>`).join('')}</div>
    <div class="sticks"><div><i></i></div><div><i></i></div></div>
    <p class="description">Keyboard · <b id="last-key">Press a key</b></p>`, 'controller-test', () => window.removeEventListener('keydown', pressed))
}
export function showInput(pad) {
  if (!panel.open || !panel.classList.contains('controller-test')) return
  $('#pad-name').textContent = pad?.id || 'Connect a controller and press a button.'
  $$('.pad-buttons b').forEach((el, i) => el.classList.toggle('pressed', !!pad?.buttons[i]?.pressed))
  $$('.sticks i').forEach((el, i) => {
    const [x, y] = pad?.axes.slice(2 * i) || [0, 0]
    el.style.transform = `translate(${(x || 0) * 24}px,${(y || 0) * 24}px)`
  })
}

let frameHandle
export function meter() {
  cancelAnimationFrame(frameHandle)
  $('#meter').hidden = !state.settings.meter
  if (!state.settings.meter && !$('#fps-value')) return
  let start = performance.now(), frames = 0
  function sample(now) {
    frames++
    if (now - start >= 550) {
      const value = `${Math.round(1000 * frames / (now - start))} FPS`
      $('#meter').textContent = value
      if ($('#fps-value')) $('#fps-value').textContent = value
      start = now
      frames = 0
    }
    frameHandle = requestAnimationFrame(sample)
  }
  frameHandle = requestAnimationFrame(sample)
}
function monitor(title) {
  const values = [
    ['Viewport', `${innerWidth} × ${innerHeight}`], ['Network', navigator.onLine ? 'Online' : 'Offline'],
    ['Battery', device.battery === null ? null : `${device.battery}%`], ['Storage used', device.storage ? `${device.storage}%` : null]
  ]
  modal(title, `<div id="fps-value">…</div><p class="fine-print">Measured in Magin-play, not in external games.</p>
    <button class="setting" role="switch" data-pref="meter" aria-checked="${!!state.settings.meter}">${icon('gauge')}<span>Show frame rate</span><i class="switch"></i></button>
    ${values.map(([name, val]) => val ? `<div class="setting"><span>${name}</span>${esc(val)}</div>` : '').join('')}`, '', () => queueMicrotask(meter))
  meter()
}
