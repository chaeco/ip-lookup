import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))
const latest = /^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m.exec(read('CHANGELOG.md'))
assert.equal(lock.version, pkg.version, 'Lockfile version differs from package.json')
assert.equal(
  lock.packages[''].version,
  pkg.version,
  'Root lockfile entry differs from package.json'
)
assert.equal(latest?.[1], pkg.version, 'Newest dated changelog entry differs from package.json')
if (process.argv.length > 2)
  assert.equal(process.argv[2], `v${pkg.version}`, 'Release tag mismatch')
console.log(`${pkg.name}@${pkg.version}: release metadata agrees`)
