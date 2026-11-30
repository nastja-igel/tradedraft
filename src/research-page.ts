import {researchAriaDE, researchDE, researchMetaDE} from '../config/research-page'

/* Research plan page behaviour: the EN/DE switch, shared with the landing and the prototype
   through the same saved choice. Kept free of app imports so the page inlines on its own. */
const langStorageKey = 'td-lang'
type Lang = 'en' | 'de'

const text = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n]'))
const aria = Array.from(document.querySelectorAll<HTMLElement>('[data-i18n-aria]'))
const EN: Record<string, string> = {}
const EN_ARIA: Record<string, string> = {}
for (const n of text) EN[n.dataset.i18n!] = n.innerHTML
for (const n of aria) EN_ARIA[n.dataset.i18nAria!] = n.getAttribute('aria-label') ?? ''
const metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]')!
const META = {en: {title: document.title, description: metaDescription.content}, de: researchMetaDE}

// Links to the other pages carry the language.
const targets: Record<string, (l: Lang) => string> = {
  index: (l) => 'index.html?lang=' + l,
  app: (l) => 'app.html?lang=' + l,
  study: (l) => 'app.html?lang=' + l + '#study'
}

function setLang(l: Lang, initial = false) {
  for (const n of text) {
    const v = l === 'de' ? researchDE[n.dataset.i18n!] : EN[n.dataset.i18n!]
    if (v != null) n.innerHTML = v
  }
  for (const n of aria) {
    const v = l === 'de' ? researchAriaDE[n.dataset.i18nAria!] : EN_ARIA[n.dataset.i18nAria!]
    if (v != null) n.setAttribute('aria-label', v)
  }
  document.documentElement.lang = l
  document.title = META[l].title
  metaDescription.content = META[l].description
  document.querySelectorAll<HTMLButtonElement>('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === l))
  })
  document.querySelectorAll<HTMLAnchorElement>('a.page-link').forEach((a) => {
    const to = targets[a.dataset.page ?? '']
    if (to) a.href = to(l)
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
