import { $, $$, view, icon, control, button, esc } from './ui.js'
import { state, device, games, native, save, toAndroid, allGames } from './store.js'
import { cover, gameIcon, artURL } from './art.js'
import { duration, filterGames } from './library.js'

export const sourceName = { android: 'Android', web: 'Web', arcade: 'Arcade' }
export const filters = { filter: 'all', tag: '' }
export function clearFilters() {
  Object.assign(filters, { filter: 'all', tag: '' })
}
export function smallArt(g) {
  return artURL(g) ? `<img src="${artURL(g)}" class="thumb" alt="" loading="lazy">` : `<span class="thumb">${gameIcon(g)}</span>`
}
export function row(g, action = 'details', end = 'chevron-right', label = '') {
  return `<button class="item-row" data-action="${action}" data-id="${esc(g.id)}">
    ${smallArt(g)}<span><b>${esc(g.name)}</b><small>${esc(label || [sourceName[g.type], g.genre || g.tags[0]].filter(Boolean).join(' · '))}</small></span>
    ${icon(end)}
  </button>`
}
function gridCard(g) {
  return `<article class="game-card">
    <button data-action="details" data-id="${esc(g.id)}" aria-label="${esc(g.name)} details" class="art-button">
      ${cover(g)}
      <span class="card-caption"><b>${esc(g.name)}</b><small>${esc(g.genre || g.tags[0] || sourceName[g.type])}${g.time ? ' · ' + duration(g.time) : ''}</small></span>
    </button>
    ${control('favorite', 'heart', g.favorite ? 'Remove from favorites' : 'Add to favorites', g.id, g.favorite ? 'liked' : '')}
  </article>`
}

export function renderLibrary() {
  const items = games()
  const tags = [...new Set(items.flatMap(g => [g.genre, ...g.tags]).filter(Boolean))].sort()
  if (!tags.includes(filters.tag)) filters.tag = ''
  const types = [...new Set(items.map(g => g.type))]
  const tabs = { all: 'All games', favorites: 'Favorites', played: 'Recent' }
  if (types.length > 1) for (const key of types) tabs[key] = sourceName[key]
  if (!tabs[filters.filter]) filters.filter = 'all'
  const sort = state.settings.sort || 'recent'
  const rows = state.settings.rows
  const shown = filterGames(items, { ...filters, sort })
  view.innerHTML = `<div class="page library-page">
    <div class="page-heading">
      <h1>Game library <span class="count">${items.length}</span></h1>
      ${button('add', 'Add game', 'plus', '', 'primary')}
    </div>
    <div class="filters">
      <div class="filter-tabs">${Object.entries(tabs).map(([id, name]) => `<button class="chip" data-filter="${id}" aria-pressed="${filters.filter === id}">${name}</button>`).join('')}</div>
      <div class="filter-tools">
        ${tags.length ? `<label class="select-control ${filters.tag ? 'active' : ''}">${icon('list-filter')}<select aria-label="Genre or tag" id="filter-tag"><option value="">All tags</option>${tags.map(tag => `<option ${filters.tag === tag ? 'selected' : ''}>${esc(tag)}</option>`).join('')}</select>${icon('chevron-down')}</label>` : ''}
        <label class="select-control">${icon('arrow-down-wide-narrow')}<select id="sort" aria-label="Sort games">${Object.entries({ recent: 'Last played', name: 'Name A–Z', time: 'Play time', added: 'Library order' }).map(([id, name]) => `<option value="${id}" ${sort === id ? 'selected' : ''}>${name}</option>`).join('')}</select>${icon('chevron-down')}</label>
        ${control('layout', rows ? 'layout-grid' : 'list', rows ? 'Poster view' : 'List view', '', 'soft')}
      </div>
    </div>
    ${shown.length ? `<div class="library-games ${rows ? 'row-view' : ''}">${shown.map(gridCard).join('')}</div>` : `<div class="empty">${icon('gamepad-2')}<h2>${filters.filter === 'favorites' ? 'No favorites here yet' : 'No matching games'}</h2>${button('clear-filters', 'Show all games', 'rotate-ccw')}${button('hidden', 'Manage hidden games', 'eye-off')}</div>`}
  </div>`
  for (const tab of $$('[data-filter]')) tab.onclick = () => {
    filters.filter = tab.dataset.filter
    renderLibrary()
    $(`[data-filter="${filters.filter}"]`).scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }
  if (tags.length) $('#filter-tag').onchange = e => { filters.tag = e.target.value; renderLibrary() }
  $('#sort').onchange = e => { state.settings.sort = e.target.value; save(); renderLibrary() }
  $('[data-action=layout]').onclick = () => { state.settings.rows = !rows; save(); renderLibrary() }
  const clear = $('[data-action=clear-filters]')
  if (clear) clear.onclick = () => { clearFilters(); renderLibrary() }
}

function stat(iconName, title, value) {
  return `<div class="stat"><span>${icon(iconName)}${title}</span><b>${esc(value)}</b></div>`
}
export function renderActivity() {
  const items = allGames()
  const titles = items.filter(g => g.goal)
  const won = titles.filter(g => g.best >= g.goal).length
  const sessions = state.sessions.filter(s => items.some(g => g.id === s.id && !g.hidden))
  const totalTime = items.reduce((total, g) => total + g.time, 0)
  const launches = items.reduce((total, g) => total + g.launches, 0)
  const challenges = titles.filter(g => !g.hidden).map(g => `<button class="challenge ${g.best >= g.goal ? 'won' : ''}" data-action="details" data-id="${g.id}">
    ${smallArt(g)}
    <span><b>${esc(g.name)}</b><small>${g.best >= g.goal ? 'Target reached' : `Best ${g.best} / ${g.goal}`}</small><progress value="${g.best}" max="${g.goal}"></progress></span>
    ${icon('trophy')}
  </button>`).join('')
  view.innerHTML = `<div class="page activity-page">
    <div class="page-heading"><h1>Activity</h1>${button('profile', state.profile.name, 'user-round')}</div>
    <div class="stats">
      ${stat('clock-3', 'Play time', duration(totalTime))}
      ${stat('gamepad-2', 'Launches', launches)}
      ${stat('trophy', 'Trophies', `${won} / ${titles.length}`)}
    </div>
    <div class="activity-columns">
      <section><h2>Recent sessions</h2>
        <div class="recent">${sessions.length ? sessions.slice(0, 12).map(s => {
          const g = items.find(g => g.id === s.id)
          const date = new Date(s.end).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
          return row(g, 'details', 'chevron-right', `${date}${s.ms ? ' · ' + duration(s.ms) : ''}${g.goal ? ' · Score ' + s.score : ''}`)
        }).join('') : `<div class="empty">${icon('history')}<h3>No sessions yet</h3><p>Launch a game to start your history.</p>${button('page', 'Choose a game', 'library', 'library')}</div>`}</div>
        <p class="fine-print">${native ? (device.usage ? 'Android time uses the last year of device usage.' : 'Allow usage access in Settings for Android play time.') : 'Play time counts active time in arcade games.'} Links count as launches.</p>
      </section>
      ${challenges ? `<section><h2>Arcade challenges</h2><div class="challenges">${challenges}</div></section>` : ''}
    </div>
  </div>`
}

export function renderApps() {
  if (device.apps === null) toAndroid('apps')
  const previous = $('#apps-search')?.value || ''
  view.innerHTML = `<div class="page apps-page">
    <div class="page-heading"><h1>Apps</h1>${button('add', 'Add to library', 'plus')}</div>
    <label class="search-field">${icon('search')}<input type="search" id="apps-search" placeholder="Search all apps" aria-label="Search apps" value="${esc(previous)}"></label>
    <div id="apps-grid"></div>
  </div>`
  const installed = new Set(games().map(g => g.pkg))
  const draw = () => {
    const query = $('#apps-search').value.toLowerCase().trim()
    const apps = device.apps?.filter(a => a.name.toLowerCase().includes(query))
    const packages = apps?.sort((a, b) => Number(installed.has(a.pkg)) - Number(installed.has(b.pkg)))
    $('#apps-grid').innerHTML = packages?.map(a => `<button data-action="open-app" data-id="${esc(a.pkg)}">${gameIcon(a)}<span>${esc(a.name)}</span></button>`).join('') || `<p class="fine-print">${device.apps ? 'No matching apps' : 'Finding apps…'}</p>`
  }
  $('#apps-search').oninput = draw
  draw()
}
