import { $, $$, view, control, button, esc, icon } from './ui.js'
import { state, current, games, save } from './store.js'
import { cover, backdrop, wordmark } from './art.js'

const scene = $('#scenery')
let lastArt = ''
let swap = 0
function showArt(game) {
  const html = backdrop(game)
  if (lastArt === html) return
  lastArt = html
  const temp = document.createElement('div')
  temp.innerHTML = html
  const art = temp.firstChild
  const request = ++swap
  function replace() {
    if (request !== swap) return
    const previous = scene.lastElementChild
    scene.replaceChildren(...(previous ? [previous, art] : [art]))
    if (previous) {
      art.classList.add('appearing')
      setTimeout(() => previous.remove(), 380)
    }
  }
  if (art.decode && scene.firstChild) art.decode().then(replace, replace)
  else replace()
}

function meta(game) {
  const parts = game.type === 'arcade'
    ? [['gamepad-2', game.genre], ['user-round', 'Single player'], ['cloud-check', 'Offline']]
    : game.type === 'android'
      ? [['smartphone', 'Installed'], ['gamepad-2', game.tags[0] || 'Android']]
      : [['globe', 'Web game'], ['external-link', new URL(game.url).hostname]]
  return parts.map(([glyph, text]) => `<span>${icon(glyph)}${esc(text)}</span>`).join('<i></i>')
}

function hero(game) {
  showArt(game)
  $('#feature').innerHTML = `<div class="feature-copy">
    <h1>${wordmark(game)}${game.subtitle && game.name === game.original ? `<span class="subtitle">${game.subtitle}</span>` : ''}</h1>
    <div class="meta">${meta(game)}</div>
    <div class="hero-actions">
      ${button('launch', 'Play now', 'play', game.id, 'primary')}
      ${control('favorite', 'heart', game.favorite ? 'Remove from favorites' : 'Add to favorites', game.id, `glass ${game.favorite ? 'liked' : ''}`)}
      ${control('details', 'ellipsis', 'Game details', game.id, 'glass')}
    </div>
  </div>`
}

export function renderHome() {
  const game = current()
  if (!game) {
    view.innerHTML = `<div class="empty"><h1>Your shelf is empty</h1>${button('add', 'Add game', 'plus', '', 'primary')}${button('hidden', 'Hidden games', 'eye-off')}</div>`
    return
  }
  view.innerHTML = `<section id="feature" aria-live="polite"></section>
    <section class="quick" aria-labelledby="quick-title">
      <div class="shelf-head">
        <h2 id="quick-title">Quick Play</h2>
        <div class="browse">
          <button data-action="page" data-id="library">View all</button>
          ${control('prev', 'chevron-left', 'Previous game', '', 'round')}
          ${control('next', 'chevron-right', 'Next game', '', 'round')}
        </div>
      </div>
      <div id="rail">
        ${games().map(g => `<button class="tile" data-action="select" data-id="${esc(g.id)}" aria-label="${esc(g.name)}" aria-pressed="${g.id === game.id}">
          ${cover(g)}${g.favorite ? `<span class="fav-marker">${icon('heart')}</span>` : ''}
        </button>`).join('')}
      </div>
    </section>`
  hero(game)
  reveal(false)
}

function reveal(smooth) {
  const rail = $('#rail')
  const tile = $('.tile[aria-pressed=true]')
  if (!tile || !rail) return
  const left = tile.offsetLeft - parseFloat(getComputedStyle(rail).paddingLeft)
  const right = tile.offsetLeft + tile.offsetWidth - rail.clientWidth + parseFloat(getComputedStyle(rail).paddingRight)
  let x = rail.scrollLeft
  if (left < x) x = left
  if (right > x) x = right
  rail.scrollTo({ left: x, behavior: smooth && !document.documentElement.classList.contains('still') ? 'smooth' : 'instant' })
}

export function select(id) {
  const game = games().find(g => g.id === id)
  if (!game) return
  state.selected = id
  save()
  if (!$('#feature')) return
  hero(game)
  for (const node of $$('.tile')) node.setAttribute('aria-pressed', node.dataset.id === id)
  reveal(true)
}
export function move(by) {
  const list = games()
  if (list.length < 2) return
  const next = (list.findIndex(g => g.id === current().id) + by + list.length) % list.length
  select(list[next].id)
}

let start
view.addEventListener('touchstart', event => {
  start = event.target.closest('#feature') ? event.touches[0] : null
}, { passive: true })
view.addEventListener('touchend', event => {
  if (!start) return
  const dx = event.changedTouches[0].clientX - start.clientX
  const dy = event.changedTouches[0].clientY - start.clientY
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) move(Math.sign(-dx))
  start = null
}, { passive: true })
window.addEventListener('resize', () => reveal(false))
