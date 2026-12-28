import { Buffer } from 'node:buffer'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { runIplocateUpdateCli, updateIplocateDatabases } from '../iplocate-update'

vi.mock('mmdb-lib', () => {
  class MockReader {
    readonly metadata: { nodeCount: number }

    constructor(db: Buffer) {
      const content = db.toString()
      if (content.startsWith('INVALID')) throw new Error('invalid mmdb')
      this.metadata = { nodeCount: content.startsWith('EMPTY') ? 0 : 1 }
    }
  }

  return { Reader: MockReader }
})

interface ServedFile {
  body: Buffer
  etag?: string
}

interface FixtureServer {
  baseUrl: string
  requests: Array<{ path: string; ifNoneMatch: string | undefined }>
  files: Record<string, ServedFile>
  close: () => Promise<void>
}

const servers: FixtureServer[] = []
let dir: string

const startServer = async (files: Record<string, ServedFile>): Promise<FixtureServer> => {
  const requests: Array<{ path: string; ifNoneMatch: string | undefined }> = []
  const server: Server = createServer((req, res) => {
    const path = req.url ?? ''
    const ifNoneMatch =
      typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined
    requests.push({ path, ifNoneMatch })
    const file = files[path]
    if (!file) {
      res.statusCode = 404
      res.end('not found')
      return
    }
    if (file.etag && ifNoneMatch === file.etag) {
      res.statusCode = 304
      res.setHeader('etag', file.etag)
      res.end()
      return
    }
    res.statusCode = 200
    if (file.etag) res.setHeader('etag', file.etag)
    res.setHeader('content-type', 'application/octet-stream')
    res.setHeader('content-length', String(file.body.length))
    res.end(file.body)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as AddressInfo
  const fixture: FixtureServer = {
    baseUrl: `http://127.0.0.1:${address.port}`,
    requests,
    files,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
  servers.push(fixture)
  return fixture
}

const countryPath = '/ip-to-country/ip-to-country.mmdb'
const asnPath = '/ip-to-asn/ip-to-asn.mmdb'

describe('iplocate database updater', () => {
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'ip-lookup-update-'))
  })

  afterEach(async () => {
    await Promise.all(servers.splice(0).map((server) => server.close()))
    rmSync(dir, { recursive: true, force: true })
  })

  it('downloads missing databases, validates them, and writes ETag sidecars', async () => {
    const server = await startServer({
      [countryPath]: { body: Buffer.from('COUNTRY-MMDB-V1'), etag: '"country-v1"' },
      [asnPath]: { body: Buffer.from('ASN-MMDB-V1'), etag: '"asn-v1"' },
    })

    const results = await updateIplocateDatabases({ directory: dir, baseUrl: server.baseUrl })

    expect(results).toEqual([
      {
        name: 'country',
        path: join(dir, 'ip-to-country.mmdb'),
        status: 'updated',
        etag: '"country-v1"',
        bytes: 15,
      },
      {
        name: 'asn',
        path: join(dir, 'ip-to-asn.mmdb'),
        status: 'updated',
        etag: '"asn-v1"',
        bytes: 11,
      },
    ])
    expect(readFileSync(join(dir, 'ip-to-country.mmdb'), 'utf8')).toBe('COUNTRY-MMDB-V1')
    expect(readFileSync(join(dir, 'ip-to-asn.mmdb'), 'utf8')).toBe('ASN-MMDB-V1')
    expect(readFileSync(join(dir, 'ip-to-country.mmdb.etag'), 'utf8')).toBe('"country-v1"\n')
    expect(readFileSync(join(dir, 'ip-to-asn.mmdb.etag'), 'utf8')).toBe('"asn-v1"\n')
    expect(server.requests).toEqual([
      { path: countryPath, ifNoneMatch: undefined },
      { path: asnPath, ifNoneMatch: undefined },
    ])
  })

  it('uses a conditional request and skips unchanged files on 304', async () => {
    const server = await startServer({
      [countryPath]: { body: Buffer.from('COUNTRY-MMDB-V1'), etag: '"country-v1"' },
    })
    await updateIplocateDatabases({
      directory: dir,
      country: true,
      asn: false,
      baseUrl: server.baseUrl,
    })

    const results = await updateIplocateDatabases({
      directory: dir,
      country: true,
      asn: false,
      baseUrl: server.baseUrl,
    })

    expect(results).toEqual([
      {
        name: 'country',
        path: join(dir, 'ip-to-country.mmdb'),
        status: 'unchanged',
        etag: '"country-v1"',
        bytes: 15,
      },
    ])
    expect(server.requests.at(-1)).toEqual({ path: countryPath, ifNoneMatch: '"country-v1"' })
  })

  it('downloads again when the upstream ETag changes', async () => {
    const server = await startServer({
      [countryPath]: { body: Buffer.from('COUNTRY-MMDB-V1'), etag: '"country-v1"' },
    })
    await updateIplocateDatabases({
      directory: dir,
      country: true,
      asn: false,
      baseUrl: server.baseUrl,
    })
    server.files[countryPath] = { body: Buffer.from('COUNTRY-MMDB-V2'), etag: '"country-v2"' }

    const results = await updateIplocateDatabases({
      directory: dir,
      country: true,
      asn: false,
      baseUrl: server.baseUrl,
    })

    expect(results[0]).toMatchObject({ status: 'updated', etag: '"country-v2"', bytes: 15 })
    expect(readFileSync(join(dir, 'ip-to-country.mmdb'), 'utf8')).toBe('COUNTRY-MMDB-V2')
    expect(readFileSync(join(dir, 'ip-to-country.mmdb.etag'), 'utf8')).toBe('"country-v2"\n')
  })

  it('keeps existing files and ETag when downloaded content is invalid', async () => {
    const targetPath = join(dir, 'ip-to-country.mmdb')
    const etagPath = `${targetPath}.etag`
    writeFileSync(targetPath, 'OLD-COUNTRY')
    writeFileSync(etagPath, '"old"\n')
    const server = await startServer({
      [countryPath]: { body: Buffer.from('INVALID-MMDB'), etag: '"new"' },
    })

    await expect(
      updateIplocateDatabases({
        directory: dir,
        country: true,
        asn: false,
        baseUrl: server.baseUrl,
      })
    ).rejects.toThrow('MMDB 校验失败（ip-to-country.mmdb）：invalid mmdb')
    expect(readFileSync(targetPath, 'utf8')).toBe('OLD-COUNTRY')
    expect(readFileSync(etagPath, 'utf8')).toBe('"old"\n')
    expect(readdirSync(dir)).toEqual(['ip-to-country.mmdb', 'ip-to-country.mmdb.etag'])
  })

  it('rejects empty databases', async () => {
    const server = await startServer({
      [countryPath]: { body: Buffer.from('EMPTY-MMDB'), etag: '"empty"' },
    })
    await expect(
      updateIplocateDatabases({
        directory: dir,
        country: true,
        asn: false,
        baseUrl: server.baseUrl,
      })
    ).rejects.toThrow('节点数为 0')
    expect(existsSync(join(dir, 'ip-to-country.mmdb'))).toBe(false)
  })

  it('keeps existing files on HTTP errors', async () => {
    const targetPath = join(dir, 'ip-to-country.mmdb')
    const etagPath = `${targetPath}.etag`
    writeFileSync(targetPath, 'OLD-COUNTRY')
    writeFileSync(etagPath, '"old"\n')
    const server = await startServer({})

    await expect(
      updateIplocateDatabases({
        directory: dir,
        country: true,
        asn: false,
        baseUrl: server.baseUrl,
      })
    ).rejects.toThrow('下载 ip-to-country.mmdb 失败：HTTP 404')
    expect(readFileSync(targetPath, 'utf8')).toBe('OLD-COUNTRY')
    expect(readFileSync(etagPath, 'utf8')).toBe('"old"\n')
  })

  it('reports a clear error for an unexpected 304 without a local file', async () => {
    const server = await startServer({})
    await server.close()
    servers.splice(0)
    const always304 = createServer((_req, res) => {
      res.statusCode = 304
      res.end()
    })
    await new Promise<void>((resolve) => always304.listen(0, '127.0.0.1', resolve))
    const { port } = always304.address() as AddressInfo
    try {
      await expect(
        updateIplocateDatabases({
          directory: dir,
          country: true,
          asn: false,
          baseUrl: `http://127.0.0.1:${port}`,
        })
      ).rejects.toThrow('远端返回 304 但本地文件不存在')
    } finally {
      await new Promise<void>((resolve) => always304.close(() => resolve()))
    }
  })

  it('removes a stale ETag sidecar when the response has no ETag', async () => {
    const targetPath = join(dir, 'ip-to-country.mmdb')
    const etagPath = `${targetPath}.etag`
    writeFileSync(targetPath, 'OLD-COUNTRY')
    writeFileSync(etagPath, '"old"\n')
    const server = await startServer({
      [countryPath]: { body: Buffer.from('NEW-COUNTRY') },
    })

    const results = await updateIplocateDatabases({
      directory: dir,
      country: true,
      asn: false,
      baseUrl: server.baseUrl,
    })

    expect(results[0].status).toBe('updated')
    expect(results[0].etag).toBeUndefined()
    expect(readFileSync(targetPath, 'utf8')).toBe('NEW-COUNTRY')
    expect(existsSync(etagPath)).toBe(false)
  })

  it('updates only the selected database and creates the target directory', async () => {
    const nested = join(dir, 'nested', 'data')
    const server = await startServer({
      [asnPath]: { body: Buffer.from('ASN-MMDB-V1'), etag: '"asn-v1"' },
    })

    const results = await updateIplocateDatabases({
      directory: nested,
      country: false,
      asn: true,
      baseUrl: server.baseUrl,
    })

    expect(results).toHaveLength(1)
    expect(results[0].name).toBe('asn')
    expect(existsSync(join(nested, 'ip-to-asn.mmdb'))).toBe(true)
    expect(existsSync(join(nested, 'ip-to-country.mmdb'))).toBe(false)
    expect(server.requests.map((request) => request.path)).toEqual([asnPath])
  })

  it('rejects empty selection and invalid timeout', async () => {
    await expect(
      updateIplocateDatabases({ directory: dir, country: false, asn: false })
    ).rejects.toThrow('至少需要更新 country 或 asn 数据库之一')
    await expect(updateIplocateDatabases({ directory: dir, timeout: 0 })).rejects.toThrow(
      'timeout 必须是正数（毫秒）'
    )
  })

  it('runs the CLI, prints updated and unchanged messages', async () => {
    const server = await startServer({
      [countryPath]: { body: Buffer.from('COUNTRY-MMDB-V1'), etag: '"country-v1"' },
    })
    const stdout: string[] = []
    const stderr: string[] = []
    const io = {
      stdout: (message: string) => stdout.push(message),
      stderr: (message: string) => stderr.push(message),
    }

    const first = await runIplocateUpdateCli(
      ['--dir', dir, '--only=country', '--timeout=5000', `--base-url=${server.baseUrl}`],
      io
    )
    const second = await runIplocateUpdateCli(
      [`--dir=${dir}`, '--only', 'country', '--base-url', server.baseUrl, '--timeout', '5000'],
      io
    )

    expect(first).toBe(0)
    expect(second).toBe(0)
    expect(stderr).toEqual([])
    expect(stdout[0]).toContain('已更新 country.is 数据库：')
    expect(stdout[0]).toContain('15 字节')
    expect(stdout[1]).toContain('已是最新 country.is 数据库：')
  })

  it('prints CLI help and reports argument or update errors', async () => {
    const stdout: string[] = []
    const stderr: string[] = []
    const io = {
      stdout: (message: string) => stdout.push(message),
      stderr: (message: string) => stderr.push(message),
    }

    expect(await runIplocateUpdateCli(['--help'], io)).toBe(0)
    expect(stdout[0]).toContain('用法：ip-lookup-update-iplocate')
    expect(await runIplocateUpdateCli(['--only', 'ip'], io)).toBe(1)
    expect(await runIplocateUpdateCli(['--dir'], io)).toBe(1)
    expect(await runIplocateUpdateCli(['--dir='], io)).toBe(1)
    expect(await runIplocateUpdateCli(['--timeout', 'abc'], io)).toBe(1)
    expect(await runIplocateUpdateCli(['--unknown'], io)).toBe(1)

    const server = await startServer({})
    expect(
      await runIplocateUpdateCli(['--dir', dir, '--only', 'asn', '--base-url', server.baseUrl], io)
    ).toBe(1)
    expect(stderr).toEqual([
      '更新失败：--only 只支持 country 或 asn',
      '更新失败：参数 --dir 缺少取值',
      '更新失败：参数 --dir 缺少取值',
      '更新失败：--timeout 必须是正数（毫秒）',
      '更新失败：未知参数：--unknown',
      '更新失败：下载 ip-to-asn.mmdb 失败：HTTP 404',
    ])
  })
})
