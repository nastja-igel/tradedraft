import {beforeEach, describe, expect, it} from 'vitest'
import type {Session} from './measure'
import {loadSessions, saveNote, saveSession} from './store'

const session = (): Session => ({id: 'P01-1', participant: 'P01', lang: 'en', p: 1, started: 1, ended: null, status: 'running', sequence: [], trials: []})

describe('researcher notes', () => {
  beforeEach(() => localStorage.clear())

  it('keeps notes when the participant tab saves its own copy of the session', () => {
    const own = session()
    saveSession(own)
    saveNote(own.id, 1, 'hesitated on the limit')
    saveSession({...own, status: 'finished'})
    const stored = loadSessions()[0]
    expect(stored.status).toBe('finished')
    expect(stored.notes?.[1]).toBe('hesitated on the limit')
  })

  it('removes a note saved as empty text', () => {
    saveSession(session())
    saveNote('P01-1', 2, 'asked about the price')
    saveNote('P01-1', 2, '  ')
    expect(loadSessions()[0].notes?.[2]).toBeUndefined()
  })
})
