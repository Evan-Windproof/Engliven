import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => entry.parentPath.slice(4) + '/' + entry.name)
  .map(path => '.' + path)
  .sort()
const hash = createHash('sha256')
for (const file of files) {
  hash.update(file).update(await readFile('dist/' + file))
}
const template = await readFile('scripts/worker.js', 'utf8')
hash.update(template)
await writeFile('dist/sw.js', template
  .replace('__VERSION__', hash.digest('hex').slice(0, 16))
  .replace('__FILES__', JSON.stringify(files)))
