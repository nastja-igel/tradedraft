import {type HintKey, heroTips, landingAriaDE, landingDE, landingMetaDE} from '../config/landing'

/* Landing page behaviour: language switch (one choice for the page and the embedded
   prototypes), the AI-first / decide-first toggle and the start-over buttons.
   English texts are captured from the markup; German comes from config/landing.ts. */

// Kept in sync by hand with config/i18n.ts and src/draft.ts: the landing entry must not
// share chunks with the app, or scripts/standalone.mjs could not inline it for file:// use.
const langStorageKey = 'td-lang'
const storagePrefix = 'tradedraft:'
type Lang = 'en' | 'de'

const text = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n]'))
const aria = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n-aria]'))
const EN: Record<string, string> = {}
const EN_ARIA: Record<string, string> = {}
for (const n of text) EN[n.dataset.i18n!] = n.innerHTML
for (const n of aria) EN_ARIA[n.dataset.i18nAria!] = n.getAttribute('aria-label') ?? ''

const hero = document.getElementById('hero-app') as HTMLIFrameElement
const frames = Array.from(document.querySelectorAll<HTMLIFrameElement>('iframe[data-hint]'))
const metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')!
const META: Record<Lang, {title: string; description: string}> = {
  en: {title: document.title, description: metaDescription.content},
  de: landingMetaDE
}
let current: Lang = 'en'

function frameUrl(f: HTMLIFrameElement, extra?: boolean): string {
  const u = new URL(f.getAttribute('src')!, location.href)
  u.searchParams.set('hint', f.dataset.hint!)
  u.searchParams.set('lang', current)
  if (extra) u.searchParams.set('r', String(Date.now()))
  u.hash = 'portfolio'
  return u.pathname.split('/').pop()! + u.search + u.hash
}

function setLang(l: Lang, initial = false) {
  current = l
  for (const n of text) {
    const v = l === 'de' ? landingDE[n.dataset.i18n!] : EN[n.dataset.i18n!]
    if (v != null) n.innerHTML = v
  }
  for (const n of aria) {
    const v = l === 'de' ? landingAriaDE[n.dataset.i18nAria!] : EN_ARIA[n.dataset.i18nAria!]
    if (v != null) n.setAttribute('aria-label', v)
  }
  document.documentElement.lang = l
  document.title = META[l].title
  metaDescription.content = META[l].description
  document.getElementById('hero-tip')!.textContent = heroTips[l][hero.dataset.hint as HintKey]
  document.querySelectorAll<HTMLButtonElement>('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === l))
  })
  // Links to the research plan and the prototype's start screen carry the language too.
  document.querySelectorAll<HTMLAnchorElement>('a.page-link').forEach((a) => {
    a.href = (a.dataset.page === 'research' ? 'research.html' : 'app.html') + '?lang=' + l
  })
  // Links into the prototype carry the language; variant cards also open their own hint mode.
  document.querySelectorAll<HTMLAnchorElement>('#open-app, .app-link').forEach((a) => {
    const hint = a.dataset.hint
    a.href = hint ? 'app.html?entry=manual&hint=' + hint + '&lang=' + l + '#portfolio' : 'app.html?lang=' + l
  })
  for (const f of frames) {
    const next = frameUrl(f)
    if (f.getAttribute('src') !== next) f.setAttribute('src', next)
  }
  try {
    localStorage.setItem(langStorageKey, l)
  } catch {
    /* storage may be blocked */
  }
  if (!initial) {
    const u = new URL(location.href)
    u.searchParams.set('lang', l)
    history.replaceState(null, '', u)
  }
}

// One language for the page and the prototype: ?lang wins, then the saved choice, then English.
const asked = new URLSearchParams(location.search).get('lang')
let saved: string | null = null
try {
  saved = localStorage.getItem(langStorageKey)
} catch {
  /* storage may be blocked */
}
const start: Lang = asked === 'de' || asked === 'en' ? asked : saved === 'de' || saved === 'en' ? saved : 'en'
setLang(start, true)

document.querySelectorAll<HTMLButtonElement>('.lang button').forEach((b) => {
  b.addEventListener('click', () => setLang(b.dataset.lang as Lang))
})

document.querySelectorAll<HTMLButtonElement>('.toggle button').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.toggle button').forEach((o) => {
      o.setAttribute('aria-pressed', String(o === b))
    })
    hero.dataset.hint = b.dataset.hint!
    hero.setAttribute('src', frameUrl(hero))
    document.getElementById('hero-tip')!.textContent = heroTips[current][b.dataset.hint as HintKey]
  })
})

// On phones "Try it" shows one device at a time; this switch picks which (CSS hides the other).
const tryIn = document.querySelector<HTMLElement>('.try-in')
document.querySelectorAll<HTMLButtonElement>('.try-switch button').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.try-switch button').forEach((o) => {
      o.setAttribute('aria-pressed', String(o === b))
    })
    if (tryIn) tryIn.dataset.show = b.dataset.show
  })
})

// Start over: clear the prototype's saved progress (same origin, language choice kept) and reload the frames.
document.querySelectorAll<HTMLElement>('[data-reset]').forEach((b) => {
  b.addEventListener('click', () => {
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith(storagePrefix))
        .forEach((k) => {
          localStorage.removeItem(k)
        })
    } catch {
      /* storage may be blocked */
    }
    for (const id of (b.dataset.reset ?? '').split(' ')) {
      const f = document.getElementById(id) as HTMLIFrameElement | null
      if (f) f.setAttribute('src', frameUrl(f, true))
    }
  })
})
