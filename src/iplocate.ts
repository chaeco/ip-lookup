import { readFileSync } from 'node:fs'

import { Reader, type Response } from 'mmdb-lib'

import { normalizeAsn, toStringValue } from './normalize'
import type { IpLookupResult, IpLookupSupplement } from './types'

/** ip-to-country.mmdb 记录 */
interface IplocateCountryRecord {
  country_code?: string
  country_name?: string
}

/** ip-to-asn.mmdb 记录 */
interface IplocateAsnRecord {
  asn?: string | number
  country_code?: string
  name?: string
  org?: string
}

/** iplocate 离线补充配置 */
export interface IplocateSupplementOptions {
  /** ip-to-country.mmdb 本地路径 */
  countryPath?: string
  /** ip-to-asn.mmdb 本地路径 */
  asnPath?: string
}

/** 读取本地 MMDB 文件 */
const loadReader = (path: string): Reader<Response> => new Reader<Response>(readFileSync(path))

/** 读取指定 IP 的记录 */
const lookupRecord = <T>(reader: Reader<Response> | undefined, ip: string): T | undefined => {
  if (!reader) return undefined
  return (reader.get(ip) as unknown as T | null) ?? undefined
}

/**
 * 创建 iplocate 离线数据补充器。
 * 数据来自 https://github.com/iplocate/ip-address-databases ，许可为 CC BY-SA 4.0，
 * 使用处需按要求署名并链接到 IPLocate.io。
 */
export const iplocateSupplement = (options: IplocateSupplementOptions): IpLookupSupplement => {
  if (!options.countryPath && !options.asnPath) {
    throw new Error('至少需要提供 countryPath 或 asnPath 之一')
  }
  const countryReader = options.countryPath ? loadReader(options.countryPath) : undefined
  const asnReader = options.asnPath ? loadReader(options.asnPath) : undefined

  return {
    enrich(result: IpLookupResult): IpLookupResult {
      const country = lookupRecord<IplocateCountryRecord>(countryReader, result.ip)
      const asn = lookupRecord<IplocateAsnRecord>(asnReader, result.ip)
      const next = { ...result }

      if (next.country === undefined) {
        const value = toStringValue(country?.country_name)
        if (value !== undefined) next.country = value
      }
      if (next.countryCode === undefined) {
        const value = toStringValue(country?.country_code) ?? toStringValue(asn?.country_code)
        if (value !== undefined) next.countryCode = value
      }
      if (next.asn === undefined) {
        const value = normalizeAsn(asn?.asn)
        if (value !== undefined) next.asn = value
      }
      if (next.organization === undefined) {
        const value = toStringValue(asn?.org) ?? toStringValue(asn?.name)
        if (value !== undefined) next.organization = value
      }

      return next
    },
  }
}
