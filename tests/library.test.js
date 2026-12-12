import test from 'node:test'
import assert from 'node:assert/strict'
import { arcade, defaultState, library, filterGames, validLink, recordSession, duration, parseTags } from '../app/src/main/assets/maginplay/js/library.js'

test('library joins sources and applies edits and stats without mutating source', () => {
  const state = defaultState()
  state.edits.ronin = { name: 'Samurai', favorite: true }
  state.stats.ronin = { played: 100, time: 5000, best: 3, launches: 1 }
  const games = library(state, [{id: 'android:test', name:'Installed', type:'android'}])
  assert.equal(games.length, 9)
  assert.equal(games[0].name, 'Samurai')
  assert.equal(games[0].original, 'Ronin')
  assert.equal(games[0].best, 3)
  assert.equal(arcade[0].name, 'Ronin')
  assert.equal(filterGames(games, {filter:'favorites'})[0].id, 'ronin')
  assert.equal(filterGames(games, {query:'installed', filter:'android'}).length, 1)
})
test('only credential-free HTTPS game shortcuts are valid', () => {
  assert.equal(validLink('https://example.com/play'), 'https://example.com/play')
  for (const url of ['javascript:alert(1)', 'http://example.com', 'https://name:secret@example.com', 'not a url']) assert.equal(validLink(url), '')
})
test('sessions record best scores and only unlock once', () => {
  const state = defaultState(), game = arcade[0]
  assert.equal(recordSession(state, game, 5000, 8, 100), true)
  assert.equal(recordSession(state, game, 2000, 9, 200), false)
  assert.deepEqual(state.stats.ronin, {time: 7000, best: 9, launches: 2, played: 200})
  assert.equal(state.sessions[0].end, 200)
  for (let i=0; i<510; i++) recordSession(state, game)
  assert.equal(state.sessions.length, 500)
})
test('formats durations and cleans tags', () => {
  assert.equal(duration(61000), '1m')
  assert.equal(duration(3660000), '1h 1m')
  assert.deepEqual(parseTags(' action, puzzle,action, , racing '), ['action','puzzle','racing'])
})
