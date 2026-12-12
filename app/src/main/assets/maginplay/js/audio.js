import { state } from './store.js'

let context, loop, gain
export let playing = ''
function audio() {
  context ||= new AudioContext()
  if (context.state === 'suspended') context.resume()
  return context
}

export function tone(frequency, length = .12, delay = 0) {
  if (state.settings.sound === false || typeof AudioContext === 'undefined') return
  const ctx = audio()
  const start = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const level = ctx.createGain()
  osc.frequency.value = frequency
  level.gain.setValueAtTime(.0001, start)
  level.gain.exponentialRampToValueAtTime(.14, start + .008)
  level.gain.exponentialRampToValueAtTime(.0001, start + length)
  osc.connect(level).connect(ctx.destination)
  osc.start(start)
  osc.stop(start + length)
}

export function volume(percent) {
  if (playing) gain.gain.setTargetAtTime(percent / 150, context.currentTime, .06)
}

// A short generated noise bed. Once built, no JS runs for the loop.
export function ambient(mode) {
  const ctx = audio()
  if (loop) {
    gain.gain.setTargetAtTime(0, ctx.currentTime, .03)
    loop.stop(ctx.currentTime + .25)
    loop = null
  }
  playing = mode === playing ? '' : mode
  if (!playing) return
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let low = 0
  for (let i = 0; i < data.length; i++) {
    const t = 2 * Math.PI * i / ctx.sampleRate
    const sample = Math.random() - .5
    low = low * .985 + sample * .08
    if (mode === 'rain') data[i] = sample * .2 + low * .7
    if (mode === 'sea') data[i] = (low + sample * .09) * (.8 + .42 * Math.sin(t / 6))
    if (mode === 'drift') data[i] = .19 * low + .08 * Math.sin(t * 110) + .05 * Math.sin(t * 165) + .04 * Math.sin(t * 220) * Math.sin(t / 3)
  }
  loop = ctx.createBufferSource()
  gain = ctx.createGain()
  gain.gain.value = 0
  loop.buffer = buffer
  loop.loop = true
  loop.connect(gain).connect(ctx.destination)
  loop.start()
  volume(state.settings.volume ?? 45)
}

document.addEventListener('visibilitychange', () => {
  if (!context) return
  if (document.hidden) context.suspend()
  else context.resume()
})
