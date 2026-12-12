import { $, $$, panel, modal, closePanel, control, icon, button, esc, toast } from './ui.js'
import { state, device, games, native, allGames, updateGame, save, toAndroid } from './store.js'
import { filterGames, validLink, duration, parseTags } from './library.js'
import { photos, backdrop, resizePhoto, savePhotos, gameIcon } from './art.js'
import { row, sourceName } from './pages.js'

export function searchPanel() {
  modal('Search games', `
    <label class="search-field">${icon('search')}<input type="search" autofocus placeholder="Name, genre or tag" aria-label="Search library" autocomplete="off" id="query"></label>
    <div class="matches"></div>`, 'search-panel')
  const field = $('#query')
  function query() {
    const items = filterGames(games(), { query: field.value })
    $('.matches').innerHTML = items.map(g => row(g)).join('') || '<p class="empty-message">No matching games</p>'
  }
  field.oninput = query
  field.onkeydown = event => {
    if (event.key === 'Enter') $('.matches button')?.click()
    if (event.key === 'ArrowDown') { event.preventDefault(); $('.matches button')?.focus() }
  }
  query()
}

export function details(game) {
  const android = game.type === 'android'
  const web = game.type === 'web'
  const caption = [game.subtitle, game.genre, sourceName[game.type]].filter(Boolean).join(' · ')
  modal(game.name, `
    <div class="detail-art">${backdrop(game)}</div>
    <p class="detail-source">${esc(caption)}</p>
    <div class="detail-tools">
      ${button('launch', 'Play now', 'play', game.id, 'primary')}
      ${control('favorite', 'heart', game.favorite ? 'Remove from favorites' : 'Add to favorites', game.id, `soft ${game.favorite ? 'liked' : ''}`)}
      ${control('edit', 'pencil', 'Edit game', game.id, 'soft')}
      ${android ? control('app-info', 'info', 'Android app info', game.pkg, 'soft') : ''}
      ${web ? control('delete', 'trash-2', 'Remove game', game.id, 'soft') : control('hide', 'eye-off', 'Hide game', game.id, 'soft')}
    </div>
    ${game.challenge ? `<p class="description">${esc(game.challenge)}</p>` : ''}
    ${web ? `<p class="description">Opens ${esc(new URL(game.url).hostname)} in your browser.</p>` : ''}
    ${game.tags.length ? `<div class="tags">${game.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="summary">
      ${game.goal ? `<span>${icon('trophy')}<small>Best score</small><b>${game.best}</b></span><span>${icon('target')}<small>Target</small><b>${game.goal}</b></span>` : `<span>${icon('gamepad-2')}<small>Launches</small><b>${game.launches}</b></span>`}
      ${web ? `<span>${icon('history')}<small>Last opened</small><b>${game.played ? new Date(game.played).toLocaleDateString() : 'Never'}</b></span>` : `<span>${icon('clock-3')}<small>Play time</small><b>${duration(game.time)}</b></span>`}
    </div>
    <div class="note-label"><label for="note">Session note</label>${control('share-note', 'share-2', 'Share note', game.id)}</div>
    <textarea id="note" placeholder="Where did you leave off?" rows="2" maxlength="320">${esc(game.note)}</textarea>
    <p class="fine-print" id="save-state">Notes save on this device.</p>`, 'details')
  panel.dataset.game = game.id
  $('#note').oninput = event => {
    updateGame(game, { note: event.target.value })
    $('#save-state').textContent = 'Saved on this device'
  }
}

export async function shareNote(game) {
  const text = `${game.name} — ${game.note || ''}`
  if (!game.note?.trim()) { $('#note').focus(); return toast('Add a note to share first.', 'notebook-pen') }
  if (native) return toAndroid('share', { text })
  try {
    if (navigator.share) return await navigator.share({ text })
    await navigator.clipboard.writeText(text)
    toast('Note copied')
  } catch (error) {
    if (error.name !== 'AbortError') {
      $('#note').select()
      toast('Select Copy to share your note.', 'clipboard')
    }
  }
}

export function hiddenPanel() {
  modal('Hidden games', `<p class="description">Restore a game to Home and the library. Hiding a game does not uninstall it.</p>
    <div class="matches">${allGames().filter(g => g.hidden).map(g => row(g, 'restore', 'eye')).join('') || '<p class="empty-message">No hidden games</p>'}</div>`)
}

export function removePanel(game, done) {
  const remove = game.type === 'web'
  modal(`${remove ? 'Remove' : 'Hide'} ${game.name}?`, `<p class="description">${remove ? 'This shortcut, custom art, notes and session history will be deleted from this device.' : 'This game will disappear from Home and the library. You can restore it from Settings.'}</p>
    <div class="end-buttons">${button('details', 'Cancel', '', game.id)}<button id="confirm" class="btn primary">${remove ? 'Remove' : 'Hide'}</button></div>`)
  $('#confirm').onclick = async () => {
    if (remove) {
      await savePhotos(game.id, { card: null, hero: null }).catch(() => {})
      state.links = state.links.filter(link => link.id !== game.id)
      state.sessions = state.sessions.filter(session => session.id !== game.id)
      delete state.edits[game.id]
      delete state.stats[game.id]
    } else updateGame(game, { hidden: true })
    if (game.id === state.selected) state.selected = ''
    save()
    closePanel()
    done()
    toast(remove ? 'Game removed' : 'Game hidden')
  }
}

export function addPanel() {
  modal('Add game', `<div class="stacked-actions">
    ${button('pick-app', 'Choose an installed app', 'smartphone')}
    ${button('add-link', 'Add a web game', 'globe')}
    ${button('hidden', 'Restore a hidden game', 'eye')}
  </div>`)
}
export function appPicker() {
  if (!device.apps) toAndroid('apps')
  modal('Choose an app', `
    <label class="search-field">${icon('search')}<input type="search" id="pick-query" placeholder="Find installed apps" aria-label="Find installed apps"></label>
    <div class="matches" id="app-results"></div>`, 'search-panel')
  $('#pick-query').oninput = updatePicker
  updatePicker()
}
export function updatePicker() {
  if (!$('#app-results')) return
  const included = new Set(games().map(g => g.pkg))
  const q = $('#pick-query').value.trim().toLowerCase()
  const apps = device.apps?.filter(app => !included.has(app.pkg) && app.name.toLowerCase().includes(q))
  $('#app-results').innerHTML = apps?.map(app => `<button data-action="add-app" data-id="${esc(app.pkg)}" class="item-row">${gameIcon(app)}<span><b>${esc(app.name)}</b></span>${icon('plus')}</button>`).join('') || `<p class="empty-message">${device.apps ? 'No more matching apps' : 'Finding apps…'}</p>`
}

export function gameForm(game, done) {
  const web = !game || game.type === 'web'
  const id = game?.id || `web-${Date.now()}`
  const edits = {}
  const uploads = [['card', 'Cover'], ['hero', 'Backdrop']]
  const previews = new Map()
  modal(game ? 'Edit game' : 'Add game', `
    <form id="game-form">
      <label>Game title<input name="title" placeholder="Name your game" required maxlength="65" value="${esc(game?.name)}"></label>
      ${web ? `<label>Web address<input name="address" type="url" inputmode="url" placeholder="https://…" required maxlength="2048" value="${esc(game?.url)}"></label>` : ''}
      <label>Tags<input name="tags" placeholder="Offline, controller, unfinished" value="${esc(game?.tags.join(', '))}" maxlength="280"></label>
      <div class="uploads">${uploads.map(([kind, title]) => `<div>
        <label class="photo-picker">${icon('image-plus')}<span>${title}</span><input type="file" accept="image/jpeg,image/png,image/webp" name="${kind}" aria-label="${title}"></label>
        <button type="button" class="clear-photo" data-size="${kind}">Reset ${title.toLowerCase()}</button>
      </div>`).join('')}</div>
      <p class="fine-print">${web ? 'Games open in your browser. ' : ''}Artwork is stored locally.</p>
      <p class="error" role="alert"></p>
      <div class="end-buttons"><button type="button" class="btn soft" ${game ? `data-action="details" data-id="${esc(id)}"` : 'data-action="close"'}>Cancel</button><button type="submit" class="btn primary">${game ? 'Save changes' : 'Add game'}</button></div>
    </form>`, 'edit-game', () => {
      for (const url of previews.values()) URL.revokeObjectURL(url)
    })
  const form = $('#game-form')
  const error = $('.error', form)
  const submit = $('[type=submit]', form)
  for (const [kind] of uploads) {
    const reset = $(`[data-size=${kind}]`, form)
    const input = form.elements[kind]
    const holder = input.closest('label')
    function preview(url) {
      holder.style.backgroundImage = url ? `linear-gradient(#08091288, #08091288), url(${url})` : ''
      reset.hidden = !url
    }
    preview(photos.get(`${id}:${kind}`))
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return
      submit.disabled = true
      error.textContent = ''
      try {
        const blob = await resizePhoto(file, kind === 'hero' ? 1600 : 720)
        if (!form.isConnected) return
        edits[kind] = blob
        if (previews.has(kind)) URL.revokeObjectURL(previews.get(kind))
        const url = URL.createObjectURL(blob)
        previews.set(kind, url)
        preview(url)
      } catch (err) { error.textContent = err.message }
      finally { submit.disabled = false }
    }
    reset.onclick = () => {
      edits[kind] = null
      input.value = ''
      preview('')
    }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const name = form.elements.title.value.trim()
    const url = web && validLink(form.elements.address.value.trim())
    if (!name) return (error.textContent = 'Enter a title.')
    if (web && !url) return (error.textContent = 'Enter an HTTPS game address.')
    const tags = parseTags(form.elements.tags.value)
    submit.disabled = true
    try {
      await savePhotos(id, edits)
    } catch {
      submit.disabled = false
      error.textContent = 'Could not store the artwork. Check free space and try again.'
      return
    }
    if (!game) {
      state.links.unshift({ id, type: 'web', url, name, tags })
      state.selected = id
    } else {
      if (web) state.links.find(link => link.id === id).url = url
      updateGame(game, { name, tags })
    }
    save()
    closePanel()
    done(!game)
    toast(game ? 'Changes saved' : `${name} added`)
  }
}
