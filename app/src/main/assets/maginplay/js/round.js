// Tiny offline games. All modes share a 600 × 320 logical surface, HUD and clock.
import { tone } from './audio.js'

const chance = n => Math.floor(Math.random() * n)
const TAU = Math.PI * 2
const white = '#fafaff', amber = '#ffb250', muted = '#ffffff33'

export function makeRound(canvas, id) {
  const ctx = canvas.getContext('2d')
  ctx.setTransform(canvas.width / 600, 0, 0, canvas.height / 320, 0, 0)
  let lives = id === 'wildwood' ? 9 : 3
  let score = 0, time = 0, feedback = '', until = 0
  function dot(x, y, r, color) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill()
  }
  function box(x, y, w, h, color) {
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h)
  }
  function text(label, x, y, color = white, size = 24) {
    ctx.fillStyle = color
    ctx.font = `700 ${size}px Inter, sans-serif`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(label, x, y)
  }
  function hit(ok) {
    if (ok) score++
    else lives--
    feedback = ok ? '+1' : 'Miss'
    until = time + .38
    tone(ok ? 520 + (score % 5) * 64 : 130)
  }

  // Two timing games: an accelerating reflected beat and a circular orbit.
  function timing(orbit) {
    let phase = 0, target = .52
    const spread = () => Math.max(.052, .123 - score * .005)
    const point = () => orbit ? phase % 1 : 1 - Math.abs(phase % 2 - 1)
    return {
      draw(dt) {
        phase += dt * (orbit ? .38 : .63) * (1 + Math.min(score, 22) * .058)
        const p = point(), w = spread()
        if (orbit) {
          ctx.lineWidth = 28
          ctx.beginPath(); ctx.arc(300, 148, 100, 0, TAU); ctx.strokeStyle = '#4985ba4f'; ctx.stroke()
          ctx.beginPath(); ctx.arc(300, 148, 100, (target - w) * TAU, (target + w) * TAU)
          ctx.strokeStyle = '#35def6'; ctx.stroke()
          dot(300, 148, 37, '#365eb9'); dot(291, 138, 23, '#578edd')
          dot(300 + 100 * Math.cos(p * TAU), 148 + 100 * Math.sin(p * TAU), 13, white)
        } else {
          dot(300, 146, 105, '#b8322388'); dot(300, 146, 87, '#d64028ad')
          box(40, 146, 520, 10, muted)
          box(40 + (target - w) * 520, 123, w * 1040, 56, '#ff592b')
          box(40, 150, 520, 2, '#ffffff99')
          const x = 40 + p * 520
          box(x - 3, 98, 6, 106, white)
          dot(x, 96, 7, white); dot(x, 205, 7, white)
        }
        text(orbit ? 'Tap to dock' : 'Tap to stop', 300, 282, white, 21)
      },
      input() {
        const p = point()
        hit(Math.abs(p - target) <= spread())
        target = p > .5 ? .14 + Math.random() * .2 : .66 + Math.random() * .2
      }
    }
  }
  function lanes(snow) {
    let lane = 1, obstacle = chance(3), y = -5
    const x = n => 150 + n * 150
    function car(cx, cy, color) {
      box(cx - 21, cy - 32, 42, 64, color)
      box(cx - 17, cy - 18, 34, 14, '#182038')
      box(cx - 16, cy + 15, 32, 9, '#182038')
      for (const dx of [-18, 8]) box(cx + dx, cy - 31, 10, 4, white)
    }
    return {
      draw(dt) {
        const dy = dt * (195 + Math.min(340, score * 16))
        y += dy
        if (y >= 254) {
          hit((lane === obstacle) === snow)
          y = -55
          obstacle = chance(3)
        }
        box(75, 0, 450, 320, snow ? '#b5dcff' : '#101420cc')
        for (let i = 0; i < 4; i++) {
          for (let k = -1; k < 7; k++) box(73 + 150 * i, k * 60 + y % 60, 4, 35, '#ffffff88')
        }
        if (snow) {
          box(x(obstacle) - 63, y, 126, 7, '#007769')
          for (const side of [-1, 1]) {
            box(x(obstacle) + side * 60 - 4, y - 42, 8, 45, '#193470')
            box(x(obstacle) + side * 60 - 10, y - 42, 20, 18, '#f93812')
          }
          box(x(lane) - 9, 224, 18, 63, '#242f53'); dot(x(lane), 254, 21, '#ff511c'); dot(x(lane), 250, 12, white)
        } else {
          car(x(obstacle), y, '#ff3f49'); car(x(lane), 254, '#ffd320')
        }
        text('‹', 35, 160, white, 34); text('›', 565, 160, white, 34)
      },
      input(key) {
        if (key === 'left') lane = Math.max(0, lane - 1)
        if (key === 'right') lane = Math.min(2, lane + 1)
      }
    }
  }
  function rhythm() {
    let note = chance(2), y = 0
    function next(ok) { hit(ok); y = 0; note = chance(2) }
    return {
      draw(dt) {
        y += dt * Math.min(500, 230 + score * 12)
        if (y > 287) next(false)
        box(95, 204, 410, 80, '#d139973a'); box(95, 243, 410, 3, '#ff6bd3')
        for (const i of [0, 1]) {
          const x = 200 + 200 * i
          dot(x, 244, 32, muted)
          text(i ? '→' : '←', x, 244, '#fff9', 28)
          if (note === i) {
            dot(x, y, 32, i ? '#ff47cc' : '#42d8ff')
            text(i ? '→' : '←', x, y, '#0e0e26', 32)
          }
        }
      },
      input(key) {
        if (['left', 'right'].includes(key)) next(Math.abs(y - 244) <= 42 && note === Number(key === 'right'))
      }
    }
  }
  function glide() {
    let y = 140, velocity = 0, x = 520, gap = 150
    return {
      draw(dt) {
        x -= dt * Math.min(380, 173 + score * 13)
        velocity += 515 * dt
        y += velocity * dt
        if (x <= 122) {
          hit(Math.abs(y - gap) < 65)
          gap = 80 + chance(160); x = 600
        }
        if (y < 0 || y > 320) {
          hit(false); y = 140; velocity = 0; x = 520
        }
        for (let cy = gap - 95; cy > -50; cy -= 36) dot(x, cy, 30, '#cbf3ff')
        for (let cy = gap + 95; cy < 370; cy += 36) dot(x, cy, 30, '#cbf3ff')
        ctx.beginPath(); ctx.moveTo(85, y - 17); ctx.lineTo(152, y); ctx.lineTo(85, y + 17); ctx.lineTo(98, y); ctx.closePath()
        ctx.fillStyle = amber; ctx.fill()
        text('Tap to lift', 300, 290, white, 19)
      },
      input() { velocity = -192 }
    }
  }
  function runes() {
    const sequence = [chance(4), chance(4)]
    const colors = ['#e27442', '#66e7bc', '#ae99ff', '#ffd666']
    let start = .4, position = 0, flash = -1, off = 0
    const showing = () => time < start + .67 * sequence.length
    return {
      draw() {
        const step = (time - start) / .67
        const lit = showing() ? (step >= 0 && step % 1 < .72 ? sequence[Math.floor(step)] : -1) : (time < off ? flash : -1)
        text(showing() ? 'Watch the runes' : `Your turn · ${position} / ${sequence.length}`, 300, 48)
        for (let i = 0; i < 4; i++) {
          const x = 16 + i * 145
          box(x, 98, 133, 160, lit === i ? colors[i] : '#fff2')
          text(['←','↑','↓','→'][i], x + 66, 175, lit === i ? '#222' : colors[i], 45)
        }
      },
      input(key) {
        if (showing()) return
        const i = ['left','up','down','right'].indexOf(key)
        if (i < 0) return
        flash = i; off = time + .23
        if (sequence[position] === i) {
          position++
          tone(250 + i * 75)
          if (position < sequence.length) return
          hit(true); sequence.push(chance(4))
        } else hit(false)
        position = 0; start = time + .55
      }
    }
  }
  function pairs() {
    const tiles = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]
    for (let n = tiles.length - 1; n; n--) {
      const i = chance(n + 1)
      ;[tiles[i], tiles[n]] = [tiles[n], tiles[i]]
    }
    const found = new Set()
    let flipped = [], hideAt = 0, cursor = 0
    return {
      draw() {
        if (flipped.length === 2 && time >= hideAt) flipped = []
        tiles.forEach((value, i) => {
          const x = 56 + i % 4 * 123, y = 31 + Math.floor(i / 4) * 88
          const visible = flipped.includes(i) || found.has(i)
          box(x, y, 114, 80, visible ? ['#b24e49','#3d7088','#6d54a1','#357f5e','#b5812e','#af5681'][value] : '#ffffff22')
          if (cursor === i) { ctx.lineWidth = 3; ctx.strokeStyle = white; ctx.strokeRect(x, y, 114, 80) }
          text(visible ? 'ABCDEF'[value] : '?', x + 57, y + 40, white, 28)
        })
      },
      input(key, x, y) {
        if (flipped.length > 1) return
        if (key !== 'confirm') {
          cursor = (cursor + ({ left: -1, right: 1, up: -4, down: 4 }[key] || 0) + 12) % 12
          return
        }
        if (x !== undefined) {
          if (x < 56 || x >= 548 || y < 31 || y >= 295) return
          cursor = Math.floor((x - 56) / 123) + 4 * Math.floor((y - 31) / 88)
        }
        if (found.has(cursor) || flipped.includes(cursor)) return
        flipped.push(cursor)
        if (flipped.length === 2) {
          if (tiles[flipped[0]] === tiles[cursor]) {
            flipped.forEach(i => found.add(i)); flipped = []; hit(true)
          } else { hit(false); hideAt = time + .65 }
        }
      }
    }
  }

  const mode = {
    ronin: () => timing(false), orbital: () => timing(true), overdrive: () => lanes(false),
    whiteout: () => lanes(true), neon: rhythm, emberfall: runes, wildwood: pairs, skybound: glide
  }[id]()
  return {
    get score() { return score }, get lives() { return lives },
    draw(dt) {
      time += dt
      ctx.clearRect(0, 0, 600, 320)
      mode.draw(dt)
      if (time < until) text(feedback, 554, 24, feedback === '+1' ? '#70ffc5' : '#ff998a', 20)
    },
    input(key, x, y) {
      if (x !== undefined) {
        if (id === 'emberfall') key = ['left','up','down','right'][Math.min(3, Math.floor(x / 150))]
        if (['neon','whiteout','overdrive'].includes(id)) key = x < 300 ? 'left' : 'right'
      }
      mode.input(key, x, y)
    }
  }
}
