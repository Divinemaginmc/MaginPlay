// The arcade is part of the local library, not a list of pretend installed apps.
export const arcade = [
  { id: 'ronin', name: 'Ronin', subtitle: 'Shadows of Kyoto', genre: 'Action', focus: 71,
    challenge: 'Test your timing. Stop the moving marker inside the lit zone.', goal: 8 },
  { id: 'overdrive', name: 'Overdrive', genre: 'Racing', focus: 53,
    challenge: 'Change lanes to dodge traffic. Each clean pass earns a point.', goal: 15 },
  { id: 'neon', name: 'Neon Rift', genre: 'Rhythm', focus: 71,
    challenge: 'Hit each direction as the neon arrows reach the line.', goal: 12 },
  { id: 'emberfall', name: 'Emberfall', genre: 'Puzzle', focus: 67,
    challenge: 'Memorize the glowing rune sequence, then repeat it in order.', goal: 5 },
  { id: 'orbital', name: 'Orbital', genre: 'Arcade', focus: 76,
    challenge: 'Dock your satellite when it crosses the bright arc.', goal: 10 },
  { id: 'skybound', name: 'Skybound', genre: 'Adventure', focus: 69,
    challenge: 'Lift your glider on each tap. Fly through the gaps in the clouds.', goal: 8 },
  { id: 'whiteout', name: 'Whiteout', genre: 'Sports', focus: 68,
    challenge: 'Steer through the slalom gates on your way down the mountain.', goal: 12 },
  { id: 'wildwood', name: 'Wildwood', genre: 'Memory', focus: 68,
    challenge: 'Find all the matching pairs before you run out of turns.', goal: 6 }
].map(game => ({ ...game, type: 'arcade' }))

export const defaultState = () => ({
  selected: '', links: [], edits: {}, stats: {}, sessions: [], settings: {},
  profile: { name: 'Player One', avatar: 'profile' },
  timer: null, notices: [], readWelcome: false
})

export function library(state, installed = []) {
  const all = [...installed, ...state.links, ...arcade]
  return all.map((game, i) => {
    const stats = state.stats[game.id] || {}
    const edit = state.edits[game.id] || {}
    return {
      index: i, tags: [], favorite: false, ...game, ...edit,
      name: edit.name || game.name,
      original: game.name,
      played: Math.max(game.played || 0, stats.played || 0),
      time: game.time || stats.time || 0,
      best: stats.best || 0, launches: stats.launches || 0
    }
  }).sort((a, b) => b.played - a.played || a.index - b.index)
}

export function filterGames(games, { query = '', filter = 'all', tag = '', sort = 'recent' } = {}) {
  const search = query.trim().toLowerCase()
  const result = games.filter(game => {
    if (filter === 'favorites' && !game.favorite) return false
    if (filter === 'played' && !game.played) return false
    if (['android', 'web', 'arcade'].includes(filter) && filter !== game.type) return false
    if (tag && game.genre !== tag && !game.tags.includes(tag)) return false
    return [game.name, game.subtitle, game.genre, ...game.tags].join(' ').toLowerCase().includes(search)
  })
  if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name))
  if (sort === 'time') result.sort((a, b) => b.time - a.time)
  if (sort === 'added') result.sort((a, b) => a.index - b.index)
  return result
}

export function validLink(input) {
  try {
    const url = new URL(input)
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return ''
    return url.href
  } catch { return '' }
}

export function recordSession(state, game, ms = 0, score = 0, now = Date.now()) {
  const stats = state.stats[game.id] ||= { time: 0, best: 0, launches: 0 }
  const unlocked = stats.best < game.goal && score >= game.goal
  stats.played = now
  stats.time += ms
  stats.best = Math.max(stats.best, score)
  stats.launches++
  state.sessions.unshift({ id: game.id, name: game.name, end: now, ms, score })
  state.sessions.length = Math.min(500, state.sessions.length)
  return unlocked
}

export function duration(ms) {
  const m = Math.floor(ms / 60000)
  if (!m) return `${Math.floor(ms / 1000)}s`
  if (m < 60) return `${m}m`
  return `${Math.floor(m / 60)}h ${m % 60}m`
}

export function parseTags(input) {
  return [...new Set(input.split(',').map(tag => tag.trim().slice(0, 24)).filter(Boolean))].slice(0, 12)
}
