import type {Session} from './measure'

/* Study sessions live in this browser's localStorage under participant codes only.
   The key does not start with "tradedraft:", so the landing's "Start over" never deletes study data. */
export const sessionsKey = 'tradedraft-sessions'

const isSession = (v: unknown): v is Session => {
  const s = v as Session
  return !!s && typeof s.id === 'string' && typeof s.participant === 'string' && Array.isArray(s.sequence) && Array.isArray(s.trials) && (s.status === 'running' || s.status === 'finished')
}

export function loadSessions(): Session[] {
  try {
    const raw = JSON.parse(localStorage.getItem(sessionsKey) || '[]')
    return Array.isArray(raw) ? raw.filter(isSession) : []
  } catch {
    return []
  }
}

function write(sessions: Session[]): boolean {
  try {
    localStorage.setItem(sessionsKey, JSON.stringify(sessions))
    return true
  } catch {
    return false
  }
}

/** Insert or replace one session by id, keeping the others. Returns false when storage is blocked. */
export function saveSession(session: Session): boolean {
  const stored = loadSessions()
  // Notes belong to the dashboard: the participant tab's own copy never overwrites what the researcher wrote.
  const notes = stored.find((s) => s.id === session.id)?.notes ?? session.notes
  const all = stored.filter((s) => s.id !== session.id)
  return write([...all, notes ? {...session, notes} : session])
}

/** Save one researcher note for the task at position n; an empty text removes it. */
export function saveNote(id: string, n: number, text: string) {
  const all = loadSessions()
  const session = all.find((s) => s.id === id)
  if (!session) return
  const notes = {...session.notes}
  if (text.trim()) notes[n] = text.trim()
  else delete notes[n]
  write([...all.filter((s) => s.id !== id), {...session, notes}])
}

export function deleteSession(id: string) {
  write(loadSessions().filter((s) => s.id !== id))
}

/** Merge session files sent by remote participants (one session or a list). Returns how many were added. */
export function importSessions(text: string): number {
  const parsed = JSON.parse(text)
  const incoming = (Array.isArray(parsed) ? parsed : [parsed]).filter(isSession)
  const ids = new Set(incoming.map((s) => s.id))
  write([...loadSessions().filter((s) => !ids.has(s.id)), ...incoming])
  return incoming.length
}

export function downloadText(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], {type}))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
