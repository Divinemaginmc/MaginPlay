export const $ = (selector, root = document) => root.querySelector(selector)
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)]
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c])
export const icon = name => `<svg class="icon i-${name}" aria-hidden="true"><use href="icons.svg#${name}"></use></svg>`
export const idAttr = id => id ? ` data-id="${esc(id)}"` : ''
export const control = (action, glyph, label, id = '', classes = '') =>
  `<button class="icon-btn ${classes}" data-action="${action}"${idAttr(id)} aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph)}</button>`
export const button = (action, label, glyph = '', id = '', classes = 'soft') =>
  `<button class="btn ${classes}" data-action="${action}"${idAttr(id)}>${glyph ? icon(glyph) : ''}${esc(label)}</button>`

export const view = $('#view')
export const panel = $('#panel')
let cleanup
export function modal(title, content, style = '', onClose) {
  if (cleanup) cleanup()
  cleanup = onClose
  panel.className = style
  panel.innerHTML = `<div class="panel-head"><h2 id="panel-title">${esc(title)}</h2>${control('close', 'x', 'Close')}</div>${content}`
  panel.scrollTop = 0
  if (!panel.open) panel.showModal()
  $('[autofocus]', panel)?.focus()
  return panel
}
export function closePanel() {
  if (cleanup) cleanup()
  cleanup = undefined
  panel.close()
  panel.replaceChildren()
}
panel.addEventListener('cancel', event => { event.preventDefault(); closePanel() })
panel.addEventListener('click', e => {
  if (e.target !== panel) return
  const { left, top, right, bottom } = panel.getBoundingClientRect()
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) closePanel()
})

let toastTimer
export function toast(message, symbol = 'check') {
  const host = panel.open ? panel : document.body
  let node = $('#toast')
  if (!node) {
    node = document.createElement('div')
    node.id = 'toast'
    node.setAttribute('role', 'status')
  }
  host.append(node)
  node.innerHTML = `${icon(symbol)}${esc(message)}`
  node.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => node.classList.remove('visible'), 2300)
}
window.addEventListener('save-failed', () => toast('Device storage is unavailable. Changes may not persist.', 'info'))
