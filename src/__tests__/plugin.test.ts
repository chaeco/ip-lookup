import axios from 'axios'
import { describe, it, expect, vi } from 'vitest'
import { IpLookupPlugin } from '../index'
import type { IpLookupProvider, IpLookupResult } from '../types'

vi.mock('axios', async () => {
  const actual = await vi.importActual<typeof import('axios')>('axios')
  const mockAxiosInstance = {
    get: vi.fn((url: string) => {
      if (url === '/text-url') {
        return Promise.resolve({ data: '2001:db8::10' })
      }
      if (url.startsWith('https://api.ip.sb/')) {
        return Promise.resolve({ data: { success: false, message: 'fixture unavailable' } })
      }
      if (url.startsWith('https://ipwhois.app/')) {
        return Promise.resolve({ data: { ip: ' 203.0.113.88 ' } })
      }
      if (url === '/fail-url') {
        return Promise.reject(new Error('parse failed'))
      }
      if (url === '/axios-error') {
        const axErr = new actual.AxiosError('Request failed', undefined, undefined, undefined, {
          status: 503,
          data: {},
          statusText: 'Service Unavailable',
          headers: {},
          config: { headers: {} } as never,
        })
        return Promise.reject(axErr)
      }
      if (url === '/unknown-error') {
        return Promise.reject('non-error-string')
      }
      return Promise.resolve({ data: { ip: '8.8.8.8', country: 'Mock' } })
    }),
  }
  return { ...actual, default: { ...actual.default, create: vi.fn(() => mockAxiosInstance) } }
})

// Also mock error.ts
vi.mock('../error.js', () => ({
  AxiosError: class AxiosError extends Error {
    constructor(m: string) {
      super(m)
      this.name = 'AxiosError'
    }
  },
}))

const mockProvider: IpLookupProvider = {
  name: 'mock-success',
  modes: ['self', 'ip'],
  responseType: 'json',
  buildUrl: () => '/mock-url',
  parse: (raw: unknown) => ({
    ip: (raw as Record<string, unknown>).ip as string,
    country: 'Mock Country',
    provider: 'mock-success',
    raw,
  }),
}

const mockFailingProvider: IpLookupProvider = {
  name: 'mock-fail',
  modes: ['self', 'ip'],
  responseType: 'json',
  buildUrl: () => '/fail-url',
  parse: () => {
    throw new Error('parse failed')
  },
}

const mockSelfOnly: IpLookupProvider = {
  name: 'mock-self',
  modes: ['self'],
  responseType: 'json',
  buildUrl: () => '/self-url',
  parse: (raw) => ({ ip: '127.0.0.1', provider: 'mock-self', raw }),
}

const mockTextProvider: IpLookupProvider = {
  name: 'mock-text',
  modes: ['self'],
  responseType: 'text',
  buildUrl: () => '/text-url',
  parse: (raw) => ({ ip: String(raw), provider: 'mock-text', raw }),
}

const mockAxiosErrorProvider: IpLookupProvider = {
  name: 'mock-axios-error',
  modes: ['self'],
  responseType: 'json',
  buildUrl: () => '/axios-error',
  parse: () => ({ ip: '', provider: 'mock-axios-error', raw: null }),
}

const mockUnknownErrorProvider: IpLookupProvider = {
  name: 'mock-unknown-error',
  modes: ['self'],
  responseType: 'json',
  buildUrl: () => '/unknown-error',
  parse: () => ({ ip: '', provider: 'mock-unknown-error', raw: null }),
}

describe('IpLookupPlugin', () => {
  it('creates instance', () => {
    expect(new IpLookupPlugin()).toBeInstanceOf(IpLookupPlugin)
  })

  it('lookupSelf succeeds', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockProvider] })
    const result = await plugin.lookupSelf()
    expect(result.provider).toBe('mock-success')
  })

  it('lookupIp succeeds', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockProvider] })
    const result = await plugin.lookupIp('8.8.8.8')
    expect(result.ip).toBe('8.8.8.8')
  })

  it('fails when parse throws', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockFailingProvider] })
    await expect(plugin.lookupSelf()).rejects.toThrow()
  })

  it('filters providers by mode', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockSelfOnly, mockProvider] })
    const result = await plugin.lookupIp('1.2.3.4')
    expect(result.provider).toBe('mock-success')
  })

  it('throws IpLookupError when all fail', async () => {
    const plugin = new IpLookupPlugin({
      providers: [mockFailingProvider, { ...mockFailingProvider, name: 'fail-2' }],
    })
    await expect(plugin.lookupSelf()).rejects.toThrow('所有 IP 查询源均失败')
  })

  it('handles text responseType provider', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockTextProvider] })
    const result = await plugin.lookupSelf()
    expect(result.provider).toBe('mock-text')
  })

  it('rotates each filtered provider list without resetting or skipping the other mode', async () => {
    const provider = (name: string, modes: IpLookupProvider['modes']): IpLookupProvider => ({
      ...mockProvider,
      name,
      modes,
      parse: (raw) => ({ ...mockProvider.parse(raw, {}), provider: name }),
    })
    const plugin = new IpLookupPlugin({
      providers: [
        provider('a', ['self', 'ip']),
        provider('b', ['ip']),
        provider('c', ['self', 'ip']),
        provider('d', ['self']),
      ],
    })
    const results = [
      await plugin.lookupSelf(),
      await plugin.lookupIp('203.0.113.88'),
      await plugin.lookupSelf(),
      await plugin.lookupIp('203.0.113.88'),
      await plugin.lookupSelf(),
      await plugin.lookupIp('203.0.113.88'),
      await plugin.lookupSelf(),
    ]
    expect(results.map((result) => result.provider)).toEqual(['a', 'a', 'c', 'b', 'd', 'c', 'a'])
  })

  it('ignores HTTP-success error payloads and continues with the real default parsers', async () => {
    vi.clearAllMocks()
    const plugin = new IpLookupPlugin()
    const result = await plugin.lookupSelf()
    expect(result).toMatchObject({ ip: '203.0.113.88', provider: 'ipwhois' })
    const http = vi.mocked(axios.create).mock.results[0].value
    expect(http.get).toHaveBeenCalledTimes(2)
  })

  it('rejects invalid IP input without any outbound request', async () => {
    vi.clearAllMocks()
    const plugin = new IpLookupPlugin()
    await expect(plugin.lookupIp('')).rejects.toBeInstanceOf(TypeError)
    await expect(plugin.lookupIp('not an IP')).rejects.toBeInstanceOf(TypeError)
    const http = vi.mocked(axios.create).mock.results[0].value
    expect(http.get).not.toHaveBeenCalled()
  })

  it('validates IPv6 input and forwards the trimmed parsed address', async () => {
    const buildUrl = vi.fn(() => '/mock-url')
    const plugin = new IpLookupPlugin({ providers: [{ ...mockProvider, buildUrl }] })
    await plugin.lookupIp(' 2001:db8::4 ')
    expect(buildUrl).toHaveBeenCalledWith({ ip: '2001:db8::4' })
  })

  it('rejects an invalid result rather than returning an IP-looking label', async () => {
    const plugin = new IpLookupPlugin({
      providers: [
        { ...mockProvider, parse: (raw) => ({ ...mockProvider.parse(raw, {}), ip: 'not-an-ip' }) },
      ],
    })
    await expect(plugin.lookupSelf()).rejects.toThrow('响应未包含有效的 IP 地址')
  })

  it('reports that no provider supports the selected mode', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockSelfOnly] })
    await expect(plugin.lookupIp('203.0.113.88')).rejects.toThrow('没有支持当前查询模式的服务商')
  })

  it('creates instance with custom startIndex', () => {
    const plugin = new IpLookupPlugin({ providers: [mockProvider], startIndex: 0 })
    expect(plugin).toBeInstanceOf(IpLookupPlugin)
  })

  it('reports AxiosError with HTTP status in reason', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockAxiosErrorProvider] })
    await expect(plugin.lookupSelf()).rejects.toThrow('所有 IP 查询源均失败')
  })

  it('reports unknown error values in reason', async () => {
    const plugin = new IpLookupPlugin({ providers: [mockUnknownErrorProvider] })
    await expect(plugin.lookupSelf()).rejects.toThrow('所有 IP 查询源均失败')
  })

  it('applies supplement to a successful result after provider parsing', async () => {
    const supplement = {
      enrich: vi.fn((result: IpLookupResult): IpLookupResult => ({ ...result, asn: '15169' })),
    }
    const plugin = new IpLookupPlugin({ providers: [mockProvider], supplement })
    const result = await plugin.lookupIp('8.8.8.8')
    expect(result).toMatchObject({ ip: '8.8.8.8', provider: 'mock-success', asn: '15169' })
    expect(supplement.enrich).toHaveBeenCalledTimes(1)
    expect(supplement.enrich).toHaveBeenCalledWith(
      expect.objectContaining({ ip: '8.8.8.8', country: 'Mock Country' })
    )
  })

  it('does not call supplement when no provider succeeds', async () => {
    const supplement = {
      enrich: vi.fn((result: IpLookupResult): IpLookupResult => result),
    }
    const plugin = new IpLookupPlugin({ providers: [mockFailingProvider], supplement })
    await expect(plugin.lookupSelf()).rejects.toThrow('所有 IP 查询源均失败')
    expect(supplement.enrich).not.toHaveBeenCalled()
  })

  it('propagates supplement errors without failing over to another provider', async () => {
    const buildUrl = vi.fn(() => '/mock-url')
    const secondProvider = { ...mockProvider, name: 'second', buildUrl }
    const supplement = {
      enrich: () => {
        throw new Error('补充数据读取失败')
      },
    }
    const plugin = new IpLookupPlugin({
      providers: [mockProvider, secondProvider],
      supplement,
    })
    await expect(plugin.lookupIp('8.8.8.8')).rejects.toThrow('补充数据读取失败')
    expect(buildUrl).not.toHaveBeenCalled()
  })
})
