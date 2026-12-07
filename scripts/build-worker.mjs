import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const output = process.argv[2] ?? 'dist'
const excluded = new Set(['sw.js', '_headers', '_redirects', 'recover.html', 'recover.js'])
const files = (await readdir(output, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(output, join(entry.parentPath, entry.name)))
  .filter(path => !excluded.has(path))
  .map(path => './' + path.replaceAll('\\', '/'))
  .sort()
const template = await readFile('scripts/worker.js', 'utf8')
const release = createHash('sha256').update(template)
const entries = {}
for (const file of files) {
  const digest = createHash('sha256').update(await readFile(join(output, file))).digest('hex')
  entries[file] = digest
  release.update(file).update(digest)
}
await writeFile(join(output, 'sw.js'), template
  .replace('__VERSION__', release.digest('hex').slice(0, 16))
  .replace('__ENTRIES__', JSON.stringify(entries)))
