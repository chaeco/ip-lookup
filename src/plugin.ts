import { isIP } from 'node:net'

import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios'

import { defaultProviders } from './providers'
import type {
  IpLookupMode,
  IpLookupOptions,
  IpLookupProvider,
  IpLookupResult,
  IpLookupSupplement,
} from './types'

/** IP 查询错误 */
export class IpLookupError extends Error {
  /** 查询失败详情 */
  readonly reasons: readonly string[]

  constructor(reasons: readonly string[]) {
    super(`所有 IP 查询源均失败：${reasons.join('；')}`)
    this.name = 'IpLookupError'
    this.reasons = reasons
  }
}

/** IP 查询插件 */
export class IpLookupPlugin {
  /** HTTP 客户端 */
  private readonly http: AxiosInstance

  /** Provider 列表 */
  private readonly providers: readonly IpLookupProvider[]

  /** 查询模式各自持有其兼容服务商列表的下一次下标。 */
  private readonly cursors: Record<IpLookupMode, number>

  /** 可选的结果补充器 */
  private readonly supplement?: IpLookupSupplement

  constructor(options: IpLookupOptions = {}) {
    this.providers = [...(options.providers ?? defaultProviders)]
    this.supplement = options.supplement
    const startIndex = options.startIndex ?? 0
    const cursor = Number.isSafeInteger(startIndex) ? startIndex : 0
    this.cursors = { self: cursor, ip: cursor }
    this.http = axios.create({
      timeout: options.timeout ?? 8000,
      maxRedirects: 3,
      headers: {
        Accept: 'application/json,text/plain,*/*',
        'User-Agent': 'ChaecoIpLookup (+https://github.com/chaeco/ip-lookup)',
      },
    })
  }

  /** 查询当前公网 IP 信息 */
  lookupSelf(): Promise<IpLookupResult> {
    return this.lookup()
  }

  /** 查询指定 IP 信息 */
  lookupIp(ip: string): Promise<IpLookupResult> {
    return this.lookup(ip)
  }

  /** 查询 IP 信息并自动轮转可用 Provider */
  async lookup(ip?: string): Promise<IpLookupResult> {
    const requestedIp = ip?.trim()
    if (requestedIp !== undefined && !isIP(requestedIp)) {
      throw new TypeError('请输入有效的 IPv4 或 IPv6 地址')
    }

    const mode: IpLookupMode = requestedIp === undefined ? 'self' : 'ip'
    const providers = this.providers.filter((provider) => provider.modes.includes(mode))
    const reasons: string[] = []
    const count = providers.length
    if (count === 0) throw new IpLookupError(['没有支持当前查询模式的服务商'])

    const start = ((this.cursors[mode] % count) + count) % count
    let normalized: IpLookupResult | undefined
    for (let offset = 0; offset < count; offset++) {
      const index = (start + offset) % count
      const provider = providers[index]
      try {
        const raw = await this.fetchProvider(provider, requestedIp)
        const result = provider.parse(raw, { ip: requestedIp })
        const resultIp = typeof result?.ip === 'string' ? result.ip.trim() : ''
        if (!isIP(resultIp)) throw new Error('响应未包含有效的 IP 地址')
        this.cursors[mode] = (index + 1) % count
        normalized = { ...result, ip: resultIp }
        break
      } catch (error: unknown) {
        reasons.push(`${provider.name}: ${this.getErrorMessage(error)}`)
      }
    }

    if (normalized === undefined) throw new IpLookupError(reasons)
    return this.supplement ? await this.supplement.enrich(normalized) : normalized
  }

  /** 请求单个 Provider */
  private async fetchProvider(provider: IpLookupProvider, ip?: string): Promise<unknown> {
    const response: AxiosResponse<unknown> = await this.http.get(provider.buildUrl({ ip }), {
      responseType: provider.responseType === 'text' ? 'text' : 'json',
      transformResponse:
        provider.responseType === 'text' ? [(data: unknown): unknown => data] : undefined,
    })
    return response.data
  }

  /** 获取错误信息 */
  private getErrorMessage(error: unknown): string {
    if (error instanceof AxiosError) {
      return error.response?.status ? `HTTP ${error.response.status}` : error.message
    }

    if (error instanceof Error) {
      return error.message
    }

    return '未知错误'
  }
}

/** 创建 IP 查询插件 */
export const createIpLookupPlugin = (options: IpLookupOptions = {}): IpLookupPlugin =>
  new IpLookupPlugin(options)
