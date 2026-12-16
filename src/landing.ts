import {landingAriaDE, landingDE, landingMetaDE} from '../config/landing'

/* Landing page behaviour: one language switch for the page and every link into the prototype.
   English texts are captured from the markup; German comes from config/landing.ts.
   The landing tells the case with illustrations; the prototype opens in its own tab. */

// Kept in sync by hand with config/i18n.ts: the landing entry must not share chunks with the app,
// or scripts/standalone.mjs could not inline it for file:// use.
const langStorageKey = 'td-lang'
type Lang = 'en' | 'de'

const text = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n]'))
const aria = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n-aria]'))
const EN: Record<string, string> = {}
const EN_ARIA: Record<string, string> = {}
for (const n of text) EN[n.dataset.i18n!] = n.innerHTML
for (const n of aria) EN_ARIA[n.dataset.i18nAria!] = n.getAttribute('aria-label') ?? ''

const metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')!
const META: Record<Lang, {title: string; description: string}> = {
  en: {title: document.title, description: metaDescription.content},
  de: landingMetaDE
}

function setLang(l: Lang, initial = false) {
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
  document.querySelectorAll<HTMLButtonElement>('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === l))
  })
  // Links to the research plan and the prototype's start screen carry the language too.
  document.querySelectorAll<HTMLAnchorElement>('a.page-link').forEach((a) => {
    a.href = (a.dataset.page === 'research' ? 'research.html' : 'app.html') + '?lang=' + l
  })
  // Links into the prototype carry the language; variant links also open their own hint mode.
  document.querySelectorAll<HTMLAnchorElement>('.app-link').forEach((a) => {
    const hint = a.dataset.hint
    a.href = hint ? 'app.html?entry=manual&hint=' + hint + '&lang=' + l + '#portfolio' : 'app.html?lang=' + l
  })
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
setLang(asked === 'de' || asked === 'en' ? asked : saved === 'de' || saved === 'en' ? saved : 'en', true)

document.querySelectorAll<HTMLButtonElement>('.lang button').forEach((b) => {
  b.addEventListener('click', () => setLang(b.dataset.lang as Lang))
})

// GitHub reports icon downloads in Releases. Use ?icons=local to keep the original
// CSS artwork in this browser, ?icons=release to enable the hosted icons again.
function allowReleaseIcons() {
  if (location.origin !== 'https://nastja-igel.github.io' || !location.pathname.startsWith('/tradedraft/')) return false
  const mode = new URLSearchParams(location.search).get('icons')
  try {
    if (mode === 'local' || mode === 'release') localStorage.setItem('td-icons', mode)
    if (localStorage.getItem('td-icons') === 'local') return false
  } catch {
    return false
  }
  return !('globalPrivacyControl' in navigator && navigator.globalPrivacyControl) && navigator.doNotTrack !== '1'
}

const logo = document.querySelector('.nav .logo')
if (logo && allowReleaseIcons()) {
  const mark = new Image(24, 24)
  mark.alt = ''
  mark.referrerPolicy = 'no-referrer'
  mark.style.verticalAlign = 'middle'
  mark.style.marginRight = '6px'
  mark.onload = () => logo.prepend(mark)
  mark.src = 'https://github.com/nastja-igel/tradedraft/releases/download/ui-icons-v1/case-mark.png'
}
