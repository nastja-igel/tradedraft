import {fileURLToPath} from 'node:url'
import {defineConfig} from 'vite'

// Three pages: the case landing (index.html), the research plan (research.html) and the prototype (app.html).
const page = (name: string) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  build: {
    // Every page is inlined into a single self-contained file by scripts/standalone.mjs,
    // so no shared chunks and no modulepreload polyfill are wanted.
    modulePreload: {polyfill: false},
    rollupOptions: {
      input: {landing: page('./index.html'), research: page('./research.html'), app: page('./app.html')}
    }
  }
})
