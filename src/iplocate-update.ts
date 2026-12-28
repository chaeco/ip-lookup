import { randomUUID } from 'node:crypto'
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'

import axios, { AxiosError, type AxiosResponse } from 'axios'
import { Reader, type Response } from 'mmdb-lib'
import type { Readable } from 'node:stream'

/** 默认官方下载源基础地址 */
const DEFAULT_BASE_URL =
  'https://media.githubusercontent.com/media/iplocate/ip-address-databases/main'

/** 默认单次请求超时（毫秒） */
const DEFAULT_TIMEOUT = 600_000

/** 数据库更新目标 */
interface DatabaseTarget {
  /** 数据库标识 */
  name: 'country' | 'asn'
  /** 本地文件名 */
  file: string
  /** 远端相对路径 */
  remotePath: string
}

/** 支持的数据库列表 */
const DATABASES: readonly DatabaseTarget[] = [
  {
    name: 'country',
    file: 'ip-to-country.mmdb',
    remotePath: 'ip-to-country/ip-to-country.mmdb',
  },
  {
    name: 'asn',
    file: 'ip-to-asn.mmdb',
    remotePath: 'ip-to-asn/ip-to-asn.mmdb',
  },
]

/** iplocate 数据库更新配置 */
export interface IplocateUpdateOptions {
  /** 数据库保存目录，默认当前工作目录 */
  directory?: string
  /** 是否更新国家数据库，默认 true */
  country?: boolean
  /** 是否更新 ASN 数据库，默认 true */
  asn?: boolean
  /** 单次请求超时（毫秒），默认 600000 */
  timeout?: number
  /** 覆盖下载源基础地址 */
  baseUrl?: string
}

/** 单个数据库更新结果 */
export interface IplocateUpdateResult {
  /** 数据库标识 */
  name: 'country' | 'asn'
  /** 本地完整路径 */
  path: string
  /** updated 表示已下载替换，unchanged 表示远端未变化 */
  status: 'updated' | 'unchanged'
  /** 当前远端 ETag（若有） */
  etag?: string
  /** 本地文件大小（字节） */
  bytes: number
}

/** CLI 输出接口 */
export interface IplocateCliIo {
  stdout: (message: string) => void
  stderr: (message: string) => void
}

/** 读取响应头的字符串值 */
const headerValue = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : undefined
  }
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    const first = value.find((item): item is string => typeof item === 'string')
    return first?.trim() || undefined
  }
  return undefined
}

/** 格式化错误信息 */
const getErrorMessage = (error: unknown): string => {
  if (error instanceof AxiosError) {
    return error.response?.status ? `HTTP ${error.response.status}` : error.message
  }
  if (error instanceof Error) return error.message
  return String(error)
}

/** 校验下载后的 MMDB 文件能否正常读取 */
const validateMmdb = (path: string, file: string): void => {
  try {
    const reader = new Reader<Response>(readFileSync(path))
    if (reader.metadata.nodeCount <= 0) throw new Error('节点数为 0')
  } catch (error) {
    throw new Error(`MMDB 校验失败（${file}）：${getErrorMessage(error)}`, { cause: error })
  }
}

/** 原子写入 ETag 边上文件；没有 ETag 时删除旧记录 */
const writeEtag = (etagPath: string, etag: string | undefined): void => {
  if (etag === undefined) {
    rmSync(etagPath, { force: true })
    return
  }
  const tempPath = `${etagPath}.${randomUUID()}.tmp`
  try {
    writeFileSync(tempPath, `${etag}\n`)
    renameSync(tempPath, etagPath)
  } finally {
    rmSync(tempPath, { force: true })
  }
}

/** 更新单个数据库 */
const updateDatabase = async (
  target: DatabaseTarget,
  directory: string,
  baseUrl: string,
  timeout: number
): Promise<IplocateUpdateResult> => {
  const targetPath = join(directory, target.file)
  const etagPath = `${targetPath}.etag`
  const url = `${baseUrl}/${target.remotePath}`
  const localEtag =
    existsSync(targetPath) && existsSync(etagPath)
      ? readFileSync(etagPath, 'utf8').trim()
      : undefined

  let response: AxiosResponse<Readable>
  try {
    response = await axios.get<Readable>(url, {
      responseType: 'stream',
      headers: localEtag ? { 'If-None-Match': localEtag } : undefined,
      timeout,
      validateStatus: (status) => status === 200 || status === 304,
    })
  } catch (error) {
    throw new Error(`下载 ${target.file} 失败：${getErrorMessage(error)}`, { cause: error })
  }

  if (response.status === 304) {
    if (!existsSync(targetPath)) {
      throw new Error(`远端返回 304 但本地文件不存在：${targetPath}`)
    }
    return {
      name: target.name,
      path: targetPath,
      status: 'unchanged',
      etag: localEtag || undefined,
      bytes: statSync(targetPath).size,
    }
  }

  const remoteEtag = headerValue(response.headers.etag)
  const expectedLength = Number(headerValue(response.headers['content-length']) ?? Number.NaN)
  const tempPath = join(directory, `.${target.file}.${randomUUID()}.tmp`)

  try {
    await pipeline(response.data, createWriteStream(tempPath))
    validateMmdb(tempPath, target.file)
    const bytes = statSync(tempPath).size
    if (Number.isFinite(expectedLength) && bytes !== expectedLength) {
      throw new Error(`文件大小不符：期望 ${expectedLength}，实际 ${bytes}`)
    }
    renameSync(tempPath, targetPath)
    writeEtag(etagPath, remoteEtag)
    return { name: target.name, path: targetPath, status: 'updated', etag: remoteEtag, bytes }
  } finally {
    rmSync(tempPath, { force: true })
  }
}

/**
 * 检查并更新本地 IPLocate MMDB 数据库。
 * 通过 ETag 条件请求跳过未变化的文件；新文件先写临时文件并校验，再原子替换，失败时保留旧文件。
 */
export const updateIplocateDatabases = async (
  options: IplocateUpdateOptions = {}
): Promise<IplocateUpdateResult[]> => {
  const selected = DATABASES.filter((database) =>
    database.name === 'country' ? options.country !== false : options.asn !== false
  )
  if (selected.length === 0) {
    throw new Error('至少需要更新 country 或 asn 数据库之一')
  }

  const timeout = options.timeout ?? DEFAULT_TIMEOUT
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new Error('timeout 必须是正数（毫秒）')
  }

  const directory = options.directory ?? process.cwd()
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '')
  mkdirSync(directory, { recursive: true })

  const results: IplocateUpdateResult[] = []
  for (const target of selected) {
    results.push(await updateDatabase(target, directory, baseUrl, timeout))
  }
  return results
}

/** CLI 帮助文本 */
const USAGE = `用法：ip-lookup-update-iplocate [选项]

选项：
  --dir <目录>            数据库保存目录（默认当前目录）
  --only <country|asn>    只更新其中一个数据库（默认两个都更新）
  --timeout <毫秒>        单次请求超时（默认 ${DEFAULT_TIMEOUT}）
  --base-url <地址>       覆盖下载源基础地址
  -h, --help              显示帮助`

/** 解析 CLI 参数 */
const parseCliArgs = (
  argv: readonly string[]
): { help: boolean; options: IplocateUpdateOptions } => {
  const options: IplocateUpdateOptions = {}
  let help = false

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    const equalsIndex = arg.indexOf('=')
    const flag = equalsIndex >= 0 ? arg.slice(0, equalsIndex) : arg
    const inlineValue = equalsIndex >= 0 ? arg.slice(equalsIndex + 1) : undefined
    const nextValue = (): string => {
      if (inlineValue !== undefined) {
        if (inlineValue.length === 0) throw new Error(`参数 ${flag} 缺少取值`)
        return inlineValue
      }
      const value = argv[++index]
      if (value === undefined) throw new Error(`参数 ${flag} 缺少取值`)
      return value
    }

    if (flag === '--help' || flag === '-h') {
      help = true
    } else if (flag === '--dir') {
      options.directory = nextValue()
    } else if (flag === '--only') {
      const value = nextValue()
      if (value === 'country') {
        options.country = true
        options.asn = false
      } else if (value === 'asn') {
        options.country = false
        options.asn = true
      } else {
        throw new Error('--only 只支持 country 或 asn')
      }
    } else if (flag === '--timeout') {
      const value = Number(nextValue())
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error('--timeout 必须是正数（毫秒）')
      }
      options.timeout = value
    } else if (flag === '--base-url') {
      options.baseUrl = nextValue()
    } else {
      throw new Error(`未知参数：${arg}`)
    }
  }

  return { help, options }
}

/** CLI 默认输出 */
const defaultCliIo: IplocateCliIo = { stdout: console.log, stderr: console.error }

/** 运行更新 CLI，返回进程退出码 */
export const runIplocateUpdateCli = async (
  argv: readonly string[],
  io: IplocateCliIo = defaultCliIo
): Promise<number> => {
  try {
    const { help, options } = parseCliArgs(argv)
    if (help) {
      io.stdout(USAGE)
      return 0
    }
    const results = await updateIplocateDatabases(options)
    for (const result of results) {
      const label = result.name === 'country' ? 'country.is' : 'ASN'
      if (result.status === 'updated') {
        io.stdout(`已更新 ${label} 数据库：${result.path}（${result.bytes} 字节）`)
      } else {
        io.stdout(`已是最新 ${label} 数据库：${result.path}`)
      }
    }
    return 0
  } catch (error) {
    io.stderr(`更新失败：${getErrorMessage(error)}`)
    return 1
  }
}
