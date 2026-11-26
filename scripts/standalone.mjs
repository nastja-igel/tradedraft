import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Bundle the static page for both Pages and a local double-click.
const folder = resolve('dist')
let html = await readFile(resolve(folder, 'index.html'), 'utf8')
for (const [tag, path] of html.matchAll(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g)) {
  const js = await readFile(resolve(folder, path), 'utf8')
  html = html.replace(tag, () => '<script type="module">' + js.replace(/<\/script/gi,'<\\/script') + '</script>')
}
for (const [tag,path] of html.matchAll(/<link[^>]+href="([^"]+\.css)"[^>]*>/g)) {
  const css = await readFile(resolve(folder, path),'utf8')
  html = html.replace(tag, () => '<style>' + css + '</style>')
}
await writeFile(resolve(folder,'index.html'),html)