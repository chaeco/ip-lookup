import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const read = (file) => readFileSync(new URL(file, root), 'utf8')
const packageVersion = JSON.parse(read('package.json')).version
const providerNames = [
  ...read('src/providers.ts')
    .split('export const defaultProviders')[1]
    .matchAll(/name: '([^']+)'/g),
].map((match) => match[1])
const canonicalNames = [
  'ip-sb',
  'ipwhois',
  'freeipapi',
  'db-ip',
  'geojs',
  'ipapi-is',
  'ipify',
  'cloudflare-trace',
  'country-is',
  'ipwho-is',
  'ipquery',
  'ident-me',
]
const displayNames = [
  'ip.sb',
  'ipwhois',
  'freeipapi',
  'DB-IP',
  'GeoJS',
  'ipapi.is',
  'ipify',
  'Cloudflare Trace',
  'country.is',
  'ipwho.is',
  'ipquery.io',
  'ident.me',
]
assert.deepEqual(
  providerNames,
  canonicalNames,
  'Confirm the docs matrix when adapter order or names change'
)
let commonResults

for (const [file, language] of [
  ['website/index.html', 'zh-CN'],
  ['website/en/index.html', 'en'],
]) {
  const html = read(file)
  assert.ok(html.includes(`lang="${language}"`))
  assert.ok(
    html.includes(`data-package-version>v${packageVersion}</span>`),
    `${file}: stale version`
  )
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1])
  assert.equal(ids.length, new Set(ids).size, `${file}: duplicate HTML id`)
  for (const anchor of ['top', 'why', 'providers', 'demo', 'custom', 'install'])
    assert.ok(ids.includes(anchor))
  for (const [, reference] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (reference.startsWith('#'))
      assert.ok(ids.includes(reference.slice(1)), `${file}: ${reference}`)
    else if (!/^https:\/\//.test(reference)) {
      const url = new URL(
        reference.endsWith('/') ? reference + 'index.html' : reference,
        new URL(file, root)
      )
      assert.ok(readFileSync(url).length > 0, `${file}: missing asset or locale`)
    }
  }
  assert.deepEqual(
    [...html.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map((match) => match[1]),
    displayNames
  )
  const data = /<script type="application\/json" id="sample-data">([^<]+)<\/script>/.exec(html)
  const samples = JSON.parse(data[1])
  assert.equal(samples.length, 3)
  const [self, lookup, invalid] = samples
  assert.equal(JSON.parse(self.output).ip, '203.0.113.7')
  assert.equal(Object.hasOwn(JSON.parse(self.output), 'isProxy'), false)
  assert.equal(JSON.parse(lookup.output).ip, '198.51.100.12')
  assert.equal(JSON.parse(lookup.output).isProxy, false)
  assert.equal(Object.hasOwn(JSON.parse(lookup.output), 'isVpn'), false)
  assert.equal(invalid.output, 'TypeError')
  const results = samples.map((sample) => [sample.code, sample.output])
  if (commonResults) assert.deepEqual(results, commonResults)
  else commonResults = results
}
for (const file of ['README.md', 'README.zh-CN.md']) {
  const text = read(file)
  assert.ok(text.includes('```mermaid'))
  assert.ok(text.split('<details').length >= 6)
  assert.ok(displayNames.every((name) => text.includes(name)))
}
const js = read('website/app.js')
assert.doesNotMatch(js, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/)
execFileSync(process.execPath, ['--check', fileURLToPath(new URL('website/app.js', root))])
console.log(
  'Bilingual Pages assets, provider matrix, static fixtures, and README structure verified'
)
