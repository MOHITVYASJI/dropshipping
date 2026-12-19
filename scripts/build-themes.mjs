// Builds what browsers load from the themes: themes/{id}/assets/theme.js (esbuild) and the editor/consent scripts in built/.
// Run `node scripts/build-themes.mjs` after changing anything in themes/*/src or features/theme-engine; the output is committed.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as esbuild from 'esbuild'

const root = process.cwd()
const sdk = join(root, 'features/theme-engine/sdk')
const { themes } = JSON.parse(readFileSync(join(root, 'themes/index.json'), 'utf8'))
const jobs = [
  [join(root, 'features/theme-engine/runtime/preview.ts'), join(root, 'built/preview.js')],
  [join(root, 'features/theme-engine/runtime/consent.ts'), join(root, 'built/consent.js')],
  ...themes
    .filter((id) => existsSync(join(root, 'themes', id, 'src/theme.ts')))
    .map((id) => [join(root, 'themes', id, 'src/theme.ts'), join(root, 'themes', id, 'assets/theme.js')]),
]
await Promise.all(
  jobs.map(([entry, outfile]) =>
    esbuild.build({
      entryPoints: [entry],
      outfile,
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      jsx: 'automatic',
      minify: true,
      alias: { '@shopnex/storefront-sdk': sdk },
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: 'warning',
    }),
  ),
)
console.log('built', jobs.map(([, out]) => out.replace(root + '/', '')).join(', '))
