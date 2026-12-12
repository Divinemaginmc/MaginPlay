import { $, icon, esc } from './ui.js'
import { state, save } from './store.js'
import { backdrop, wordmark } from './art.js'
import { tone } from './audio.js'
import { makeRound } from './round.js'

export function startArcade(game, onSession, onExit) {
  const stage = $('#game')
  const guide = ['overdrive', 'neon', 'whiteout'].includes(game.id) ? 'Tap left / right or use the arrow keys'
    : ['wildwood', 'emberfall'].includes(game.id) ? 'Tap a tile or use the arrow keys' : 'Tap the board or press Space'
  let mode = 'intro', round, frame, last, elapsed, best = game.best
  $('#shell').hidden = true
  stage.hidden = false
  stage.innerHTML = `
    ${backdrop(game)}
    <header class="game-nav">
      <button class="btn soft" id="game-exit">${icon('chevron-left')} Exit</button>
      <div class="game-title">${wordmark(game)}</div>
      <div><button id="game-sound" class="icon-btn soft" aria-label="Toggle sound effects"></button>
      <button id="game-pause" class="icon-btn soft" aria-label="Pause">${icon('pause')}</button></div>
    </header>
    <div class="game-board">
      <div class="game-score"><span>Score <b id="points">0</b></span><span>${icon('trophy')} ${game.goal}</span><span>${icon('heart')} <b id="lives">3</b></span></div>
      <div class="canvas-wrap">
        <canvas width="1200" height="640" aria-label="${esc(game.name)} arcade board"></canvas>
        <div class="game-curtain">
          <p class="label" id="game-best"></p><h2 id="game-head"></h2>
          <p id="game-desc"></p><button id="game-cta" class="btn primary"></button>
        </div>
      </div>
      <div class="guide">${guide}</div>
    </div>`
  const canvas = $('canvas', stage)
  const overlay = $('.game-curtain')
  const cta = $('#game-cta')
  const pauseBtn = $('#game-pause')
  const soundBtn = $('#game-sound')
  const points = $('#points'), lives = $('#lives')
  function sound() {
    soundBtn.innerHTML = icon(state.settings.sound === false ? 'volume-x' : 'volume-2')
    soundBtn.setAttribute('aria-pressed', state.settings.sound !== false)
  }
  sound()
  soundBtn.onclick = () => { state.settings.sound = state.settings.sound === false; save(); sound(); tone(494) }
  function curtain(title, label) {
    overlay.hidden = false
    $('#game-best').textContent = `Best ${best}  ·  Target ${game.goal}`
    $('#game-head').textContent = title
    $('#game-desc').textContent = game.challenge
    cta.innerHTML = `${icon('play')}${label}`
    pauseBtn.disabled = true
    cta.focus({ preventScroll: true })
  }
  function commit() {
    if (!round) return
    best = Math.max(best, round.score)
    onSession(Math.round(elapsed), round.score)
    round = null
  }
  function frameLoop(now) {
    const delta = Math.max(0, Math.min(64, now - last))
    elapsed += delta
    last = now
    round.draw(delta / 1000)
    if (+points.textContent !== round.score) points.textContent = round.score
    if (+lives.textContent !== round.lives) lives.textContent = round.lives
    if (round.lives <= 0 || (game.id === 'wildwood' && round.score === game.goal)) {
      mode = 'result'
      const result = `${round.score >= game.goal ? 'Target reached' : 'Round over'} · ${round.score}`
      commit()
      curtain(result, 'Play again')
    } else frame = requestAnimationFrame(frameLoop)
  }
  function resume() {
    if (mode === 'play') return
    if (mode !== 'pause') {
      round = makeRound(canvas, game.id)
      elapsed = 0
    }
    mode = 'play'
    overlay.hidden = true
    pauseBtn.disabled = false
    last = performance.now()
    frame = requestAnimationFrame(frameLoop)
  }
  function pause() {
    if (mode !== 'play') return
    mode = 'pause'
    cancelAnimationFrame(frame)
    curtain('Paused', 'Resume')
  }
  function visibility() { if (document.hidden) pause() }
  document.addEventListener('visibilitychange', visibility)
  function exit() {
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange', visibility)
    commit()
    stage.replaceChildren()
    stage.hidden = true
    $('#shell').hidden = false
    onExit()
  }
  canvas.onpointerdown = event => {
    if (mode !== 'play' || !event.isPrimary) return
    const b = canvas.getBoundingClientRect()
    round.input('confirm', (event.clientX - b.left) / b.width * 600, (event.clientY - b.top) / b.height * 320)
  }
  pauseBtn.onclick = pause
  $('#game-exit').onclick = exit
  cta.onclick = resume
  curtain(game.name, 'Start')
  return {
    exit, pause,
    command(key) {
      if (key === 'back') return mode === 'play' ? pause() : exit()
      if (key === 'pause') return mode === 'play' ? pause() : resume()
      if (mode === 'play' && ['confirm', 'up', 'right', 'down', 'left'].includes(key)) round.input(key)
      else if (key === 'confirm') resume()
    }
  }
}
