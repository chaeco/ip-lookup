import { Buffer } from 'node:buffer'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { IpLookupResult } from '../types'

import { iplocateSupplement } from '../iplocate'

const state = vi.hoisted(() => ({
  records: new Map<string, Map<string, unknown>>(),
  reads: [] as string[],
}))

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>()
  return {
    ...actual,
    readFileSync: vi.fn((path: string) => {
      state.reads.push(path)
      return Buffer.from(path)
    }),
  }
})

vi.mock('mmdb-lib', () => {
  class MockReader {
    private readonly path: string

    constructor(db: Buffer) {
      this.path = db.toString()
    }

    get(ip: string): unknown {
      return state.records.get(this.path)?.get(ip) ?? null
    }
  }

  return { Reader: MockReader }
})

const baseResult = (overrides: Partial<IpLookupResult> = {}): IpLookupResult => ({
  ip: '8.8.8.8',
  provider: 'mock',
  raw: {},
  ...overrides,
})

describe('iplocateSupplement', () => {
  beforeEach(() => {
    state.records.clear()
    state.reads.length = 0
    state.records.set('/data/country.mmdb', new Map())
    state.records.set('/data/asn.mmdb', new Map())
  })

  it('requires at least one database path', () => {
    expect(() => iplocateSupplement({})).toThrow('至少需要提供 countryPath 或 asnPath 之一')
  })

  it('loads both files and fills missing country and network fields only', () => {
    state.records.get('/data/country.mmdb')!.set('8.8.8.8', {
      country_code: 'US',
      country_name: 'United States',
    })
    state.records.get('/data/asn.mmdb')!.set('8.8.8.8', {
      asn: 15169,
      country_code: 'US',
      name: 'GOOGLE',
      org: 'Google LLC',
    })

    const supplement = iplocateSupplement({
      countryPath: '/data/country.mmdb',
      asnPath: '/data/asn.mmdb',
    })
    const result = supplement.enrich(baseResult({ countryCode: 'US' }))

    expect(result).toEqual({
      ip: '8.8.8.8',
      provider: 'mock',
      raw: {},
      countryCode: 'US',
      country: 'United States',
      asn: '15169',
      organization: 'Google LLC',
    })
    expect(state.reads).toEqual(['/data/country.mmdb', '/data/asn.mmdb'])
  })

  it('never overrides fields already returned by the provider', () => {
    state.records.get('/data/country.mmdb')!.set('8.8.8.8', {
      country_code: 'US',
      country_name: 'United States',
    })
    state.records.get('/data/asn.mmdb')!.set('8.8.8.8', {
      asn: 15169,
      country_code: 'US',
      org: 'Google LLC',
    })

    const supplement = iplocateSupplement({
      countryPath: '/data/country.mmdb',
      asnPath: '/data/asn.mmdb',
    })
    const original = baseResult({
      country: 'Existing Country',
      countryCode: 'XX',
      asn: '999',
      organization: 'Existing Org',
    })
    const result = supplement.enrich(original)

    expect(result).toEqual(original)
    expect(result).not.toBe(original)
  })

  it('can read only the ASN database and falls back to its country code', () => {
    state.records.get('/data/asn.mmdb')!.set('8.8.8.8', {
      asn: 15169,
      country_code: 'US',
      name: 'GOOGLE',
    })

    const supplement = iplocateSupplement({ asnPath: '/data/asn.mmdb' })
    const result = supplement.enrich(baseResult())

    expect(result).toEqual({
      ...baseResult(),
      countryCode: 'US',
      asn: '15169',
      organization: 'GOOGLE',
    })
    expect(state.reads).toEqual(['/data/asn.mmdb'])
  })

  it('can read only the country database', () => {
    state.records.get('/data/country.mmdb')!.set('8.8.8.8', {
      country_code: 'US',
      country_name: 'United States',
    })

    const supplement = iplocateSupplement({ countryPath: '/data/country.mmdb' })
    const result = supplement.enrich(baseResult())

    expect(result).toEqual({
      ...baseResult(),
      country: 'United States',
      countryCode: 'US',
    })
    expect('asn' in result).toBe(false)
    expect('organization' in result).toBe(false)
  })

  it('returns the result unchanged when the database has no record for the IP', () => {
    const supplement = iplocateSupplement({
      countryPath: '/data/country.mmdb',
      asnPath: '/data/asn.mmdb',
    })
    const original = baseResult()
    const result = supplement.enrich(original)

    expect(result).toEqual(original)
    expect(Object.keys(result)).toEqual(['ip', 'provider', 'raw'])
  })

  it('ignores fields that are absent from a partial record', () => {
    state.records.get('/data/country.mmdb')!.set('8.8.8.8', { country_name: 'United States' })
    state.records.get('/data/asn.mmdb')!.set('8.8.8.8', { asn: 15169 })

    const supplement = iplocateSupplement({
      countryPath: '/data/country.mmdb',
      asnPath: '/data/asn.mmdb',
    })
    const result = supplement.enrich(baseResult())

    expect(result).toEqual({
      ...baseResult(),
      country: 'United States',
      asn: '15169',
    })
  })
})
