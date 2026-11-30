import {readFile, writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

// Inline each page's scripts and styles so it works on Pages and from a local double-click.
const folder = resolve('dist')
async function inline(name) {
  let html = await readFile(resolve(folder, name), 'utf8')
  for (const [tag, path] of html.matchAll(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g)) {
    const js = await readFile(resolve(folder, path), 'utf8')
    html = html.replace(tag, () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>')
  }
  for (const [tag, path] of html.matchAll(/<link[^>]+href="([^"]+\.css)"[^>]*>/g)) {
    const css = await readFile(resolve(folder, path), 'utf8')
    html = html.replace(tag, () => '<style>' + css.replace(/<\/style/gi, '<\\/style') + '</style>')
  }
  await writeFile(resolve(folder, name), html)
  return html
}
const landing = await inline('index.html')
// Link previews (LinkedIn, Slack, messengers) need an absolute og:image URL. The Pages workflow
// passes the site address as SITE_URL; a local build keeps the relative path.
const site = (process.env.SITE_URL ?? '').replace(/\/+$/, '')
if (site)
  await writeFile(
    resolve(folder, 'index.html'),
    landing.replace(/(<meta property="og:image" content=")(?:\.\/)?og\.png(")/, `$1${site}/og.png$2`).replace('</head>', `<meta property="og:url" content="${site}/">\n</head>`)
  )
await inline('research.html')
const app = await inline('app.html')
await writeFile(resolve(folder, 'layouts.html'), app.replace('<title>TradeDraft — prototype</title>', '<title>TradeDraft — layout variants</title>'))
