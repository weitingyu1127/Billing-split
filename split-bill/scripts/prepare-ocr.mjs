import { copyFile, mkdir, readdir } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const assets = new URL('public/ocr/', root)
const core = new URL('node_modules/tesseract.js-core/', root)
const coreFiles = (await readdir(core)).filter((name) => /^tesseract-core.*-lstm\.wasm\.js$/.test(name))
if (!coreFiles.length) throw new Error('No OCR core files found. Install the OCR dependencies first.')

await Promise.all([
  mkdir(new URL('core/', assets), { recursive: true }),
  mkdir(new URL('lang/', assets), { recursive: true }),
])

await Promise.all([
  ...coreFiles.map((name) => copyFile(new URL(name, core), new URL('core/' + name, assets))),
  copyFile(new URL('node_modules/tesseract.js/dist/worker.min.js', root), new URL('worker.min.js', assets)),
  copyFile(
    new URL('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', root),
    new URL('lang/eng.traineddata.gz', assets),
  ),
])

console.log('Prepared local OCR assets in public/ocr.')
