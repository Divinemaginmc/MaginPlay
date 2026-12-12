import { $, $$, panel, view } from './ui.js'
import { native } from './store.js'
import { page, sections } from './shell.js'
import { showInput } from './gadgets.js'

const directions = ['left', 'right', 'up', 'down']
const keys = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  Escape: 'back', Enter: 'confirm', ' ': 'confirm', '/': 'search',
  x: 'details', q: 'prev-page', e: 'next-page', f: 'full', p: 'pause'
}

// Find the nearest control in a direction, including scrollable off-screen rows.
function focusNext(key) {
  const scope = panel.open ? panel : $('#shell')
  const nodes = $$('button, select, input, textarea', scope).filter(el => !el.disabled && el.offsetWidth)
  const here = document.activeElement
  let candidate
  if (!nodes.includes(here)) {
    candidate = nodes.find(el => view.contains(el)) || nodes[0]
  } else {
    const axis = ['left', 'right'].includes(key) ? 'x' : 'y'
    const sign = ['up', 'left'].includes(key) ? -1 : 1
    const center = el => {
      const rect = el.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    }
    const origin = center(here)
    let best = Infinity
    for (const el of nodes) {
      const pos = center(el)
      const step = sign * (pos[axis] - origin[axis])
      if (step < 3) continue
      const off = axis === 'x' ? Math.abs(pos.y - origin.y) : Math.abs(pos.x - origin.x)
      const cost = step + off * 2.8
      if (cost < best) { candidate = el; best = cost }
    }
  }
  if (candidate) {
    candidate.focus({ preventScroll: true })
    candidate.classList.add('focus-pad')
    candidate.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
function gamepads() {
  try { return Array.from(navigator.getGamepads?.() || []).filter(Boolean) }
  catch { return [] }
}

export function initInput(action, game) {
  function send(key) {
    if (game()) return game().command(key)
    if (key === 'back') return action('back')
    if (panel.open && panel.classList.contains('controller-test')) return
    const focused = document.activeElement
    if (key === 'confirm') {
      if (focused.matches('button,input,select')) focused.click()
      else if (!panel.open && page() === 'home') action('launch')
      else focusNext('down')
    } else if (directions.includes(key)) {
      if (!panel.open && page() === 'home' && (key === 'left' || key === 'right')) {
        focused.blur()
        action(key === 'left' ? 'prev' : 'next')
      } else focusNext(key)
    } else if (!panel.open) {
      if (key.endsWith('-page')) {
        const delta = key === 'prev-page' ? -1 : 1
        action('page', sections[(sections.indexOf(page()) + delta + sections.length) % sections.length])
      } else if (key === 'details') {
        if (page() === 'home') action('details')
        else if (focused.closest('.game-card')) action('details', focused.dataset.id)
      } else if (key === 'search' || key === 'full') action(key)
    }
  }
  document.addEventListener('focusout', e => e.target.classList.remove('focus-pad'))
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return
    const key = keys[e.key] || keys[e.key.toLowerCase()]
    if (!key || (e.repeat && !directions.includes(key))) return
    if (e.target.matches('input,select,textarea') && key !== 'back') return
    if (key === 'confirm' && e.target.matches('button') && !game()) return
    if (panel.open && key !== 'back' && !directions.includes(key)) return
    e.preventDefault()
    send(key)
  })

  let request, previous = new Set(), repeat = 0
  const buttons = ['confirm', 'back', 'details', 'search', 'prev-page', 'next-page', null, null, 'back', 'pause', null, null, 'up', 'down', 'left', 'right']
  function poll(now) {
    const pad = gamepads()[0]
    showInput(pad)
    if (!pad) { previous.clear(); return }
    const pressed = new Set(buttons.filter((key, i) => key && pad.buttons[i]?.pressed))
    if (Math.abs(pad.axes[0]) > .6) pressed.add(pad.axes[0] < 0 ? 'left' : 'right')
    if (Math.abs(pad.axes[1]) > .6) pressed.add(pad.axes[1] < 0 ? 'up' : 'down')
    for (const key of pressed) {
      if (!previous.has(key) || (directions.includes(key) && now >= repeat)) {
        repeat = now + (previous.has(key) ? 160 : 400)
        send(key)
      }
    }
    previous = pressed
    request = requestAnimationFrame(poll)
  }
  function checkPad() {
    cancelAnimationFrame(request)
    request = requestAnimationFrame(poll)
  }
  window.addEventListener('gamepadconnected', checkPad)
  window.addEventListener('gamepaddisconnected', checkPad)
  checkPad()

  view.addEventListener('contextmenu', event => {
    const tile = event.target.closest('.tile')
    if (!tile) return
    event.preventDefault()
    action('details', tile.dataset.id)
  })
  if (native) {
    let start
    view.addEventListener('touchstart', event => {
      if (page() === 'home') start = event.touches[0]
    }, { passive: true })
    view.addEventListener('touchend', event => {
      const end = event.changedTouches[0]
      if (start && start.clientY - end.clientY > 68 && Math.abs(start.clientX - end.clientX) < 50) action('page', 'apps')
      start = null
    }, { passive: true })
  }
}
