import { $, view, closePanel, panel, toast } from './ui.js'
import { updateGame, current, games, allGames, native, toAndroid, state, device, save } from './store.js'
import { recordSession, validLink } from './library.js'
import { restorePhotos } from './art.js'
import { initShell, shell, page, refreshHeader, renderHints, renderStatus, toggleFull } from './shell.js'
import { renderHome, select, move } from './home.js'
import { renderActivity, renderApps, renderLibrary, clearFilters } from './pages.js'
import { addPanel, appPicker, details, gameForm, hiddenPanel, removePanel, searchPanel, shareNote, updatePicker } from './collection.js'
import { profile, settingsPanel, togglePreference, notifications, notify, controls } from './preferences.js'
import { gadget, meter, renderGadgets, syncTimer } from './gadgets.js'
import { initInput } from './input.js'

let arcade = null
let launching = false
const pages = { home: renderHome, library: renderLibrary, activity: renderActivity, gadgets: renderGadgets, apps: renderApps }
function draw() {
  if (!arcade) pages[page()]()
}
function navigate(next) {
  closePanel()
  shell.dataset.page = next
  view.scrollTop = 0
  refreshHeader()
  renderHints()
  draw()
}

function session(game, ms, score) {
  state.selected = game.id
  const trophy = recordSession(state, game, ms, score)
  if (trophy) notify('trophy', `${game.name} trophy earned`, `You reached ${score} points. View your arcade challenges.`)
  save()
}
async function launch(game) {
  if (!game || arcade || launching) return
  if (game.type === 'android') {
    toAndroid('launch', { pkg: game.pkg })
  } else if (game.type === 'web') {
    const url = validLink(game.url)
    if (!url) return toast('Invalid game address.', 'info')
    if (native) toAndroid('link', { url, id: game.id })
    else {
      window.open(url, '_blank', 'noopener,noreferrer')
      session(game)
      closePanel()
      draw()
    }
  } else {
    closePanel()
    launching = true
    try {
      const { startArcade } = await import('./arcade.js')
      arcade = startArcade(game, (ms, score) => session(game, ms, score), () => {
        arcade = null
        draw()
      })
    } catch (err) {
      $('#game').hidden = true
      shell.hidden = false
      toast('Could not start the game. Please try again.', 'info')
      console.error(err)
    } finally { launching = false }
  }
}

function action(type, id) {
  const getGame = () => id ? allGames().find(g => g.id === id) : current()
  switch (type) {
    case 'page': navigate(id); break
    case 'full':
      if (panel.open) closePanel()
      toggleFull()
      break
    case 'prev': move(-1); break
    case 'next': move(1); break
    case 'select':
      if (current()?.id === id) launch(getGame())
      else select(id)
      break
    case 'launch': launch(getGame()); break
    case 'favorite': {
      const game = getGame()
      if (!game) break
      updateGame(game, { favorite: !game.favorite })
      draw()
      if (panel.open) details(getGame())
      else toast(game.favorite ? 'Removed from favorites' : 'Added to favorites', 'heart')
      break
    }
    case 'note':
    case 'details': {
      const game = getGame()
      if (!game) break
      details(game)
      if (type === 'note') $('#note').focus()
      break
    }
    case 'share-note': shareNote(getGame()); break
    case 'search': searchPanel(); break
    case 'profile': profile(draw); break
    case 'settings': settingsPanel(); break
    case 'notifications': notifications(); break
    case 'help': controls(); break
    case 'timer': gadget('timer'); break
    case 'gadget': gadget(id); break
    case 'hidden': hiddenPanel(); break
    case 'restore':
      updateGame(getGame(), { hidden: false })
      draw()
      hiddenPanel()
      break
    case 'hide':
    case 'delete': removePanel(getGame(), draw); break
    case 'add':
    case 'add-link':
    case 'edit':
      if (type === 'add' && native) addPanel()
      else gameForm(type === 'edit' ? getGame() : null, added => {
        if (added) { clearFilters(); navigate('home') }
        else draw()
      })
      break
    case 'apps': navigate('apps'); break
    case 'pick-app': appPicker(); break
    case 'add-app': {
      const hidden = allGames().find(g => g.pkg === id)
      if (hidden) { updateGame(hidden, { hidden: false }); navigate('library') }
      else toAndroid('add', { pkg: id })
      break
    }
    case 'open-app': toAndroid('launch', { pkg: id }); break
    case 'app-info': toAndroid(type, { pkg: id }); break
    case 'home-settings':
    case 'usage-settings':
    case 'classic': toAndroid(type); break
    case 'close': closePanel(); break
    case 'back':
      if (panel.open) closePanel()
      else if (arcade) arcade.command('back')
      else if (page() !== 'home') navigate('home')
      else toAndroid('background')
      break
  }
}

function receive({ data }) {
  const msg = JSON.parse(data)
  switch (msg.type) {
    case 'games':
      device.installed = msg.items
      draw()
      updatePicker()
      break
    case 'apps':
      device.apps = msg.items
      if (page() === 'apps') draw()
      updatePicker()
      break
    case 'system':
      Object.assign(device, msg.values)
      renderStatus()
      renderHints()
      if (panel.open && panel.classList.contains('settings')) settingsPanel()
      break
    case 'added':
      state.selected = msg.id
      save()
      clearFilters()
      navigate('home')
      toast('Game added')
      break
    case 'launched': {
      const game = games().find(g => g.id === msg.id)
      if (game) session(game)
      closePanel()
      draw()
      break
    }
    case 'back': action('back'); break
    case 'home':
      arcade?.exit()
      navigate('home')
      break
    case 'pause': arcade?.pause(); break
    case 'error': toast(msg.message, 'info'); break
  }
}

document.addEventListener('click', event => {
  const el = event.target.closest('[data-action],[data-pref]')
  if (!el) return
  if (el.dataset.pref) {
    togglePreference(el.dataset.pref)
    if (el.dataset.pref === 'meter') meter()
  } else action(el.dataset.action, el.dataset.id)
})
initShell()
navigate('home')
initInput(action, () => arcade)
syncTimer()
meter()
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncTimer() })
restorePhotos().then(count => { if (count) draw() }).catch(() => {})
if (native) {
  window.maginReceive = receive
  toAndroid('ready')
}
