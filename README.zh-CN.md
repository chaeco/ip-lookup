# @chaeco/ip-lookup

一个 Node.js API，查询当前公网 IP 或指定 IPv4 / IPv6。八个公共服务商适配器统一输出结构，本机查询与指定地址各自轮转。没有提供的字段保持未知。

[![npm](https://img.shields.io/npm/v/@chaeco/ip-lookup.svg)](https://www.npmjs.com/package/@chaeco/ip-lookup) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

**[English](./README.md) · [文档站](https://chaeco.github.io/ip-lookup/) · [更新日志](./CHANGELOG.md)**

[安装](#安装) · [快速开始](#快速开始) · [API](#api) · [内置服务商](#内置服务商) · [自定义服务商](#自定义服务商) · [开发](#开发)

<details open>
<summary><strong>架构图 · 从查询到归一化结果</strong></summary>

```mermaid
flowchart LR
  Self["lookupSelf()"] --> Cursor
  Ip["lookupIp(ip) / lookup(ip)"] --> Validate{"有效的 IPv4 或 IPv6？"}
  Validate -->|否| Invalid["TypeError，不发送请求"]
  Validate -->|是| Cursor["按查询模式筛选服务商，从独立游标开始"]
  Cursor --> Request["请求一个服务商并解析响应"]
  Request --> Check{"返回了有效 IP？"}
  Check -->|是| Success["返回归一化字段及来源，推进当前模式游标"]
  Check -->|请求或解析失败| Next{"还有兼容服务商？"}
  Next -->|有| Request
  Next -->|无| Error["IpLookupError，附失败原因"]
```

一次尝试一个兼容服务商，第一个有效结果即返回，**不会合并多家数据**。无参数调用 `lookup()` 与查询本机同路。

</details>

## 安装

```bash
npm install @chaeco/ip-lookup
```

Node.js 18+ · ESM 导入 · 自带 TypeScript 类型 · 运行时依赖 Axios。

## 快速开始

```ts
import { createIpLookupPlugin, IpLookupError } from '@chaeco/ip-lookup'

const lookup = createIpLookupPlugin()

try {
  const current = await lookup.lookupSelf()
  console.log(current.ip, current.provider)
  const result = await lookup.lookupIp('8.8.8.8')
  console.log(result.country ?? 'unknown', result.isProxy ?? 'unknown')
} catch (error) {
  if (error instanceof IpLookupError) {
    console.error(error.reasons)
  } else {
    throw error
  }
}
```

运行代码会访问公开服务商。[文档站示例](https://chaeco.github.io/ip-lookup/#demo) 使用保留的文档 IP，不发送查询。

## API

<details>
<summary><strong>构造方式、实例方法和配置</strong></summary>

### `createIpLookupPlugin(options?)`

返回一个 `IpLookupPlugin`，也可使用 `new IpLookupPlugin(options?)`。

| 选项         | 类型                          | 默认值             | 含义                                                 |
| ------------ | ----------------------------- | ------------------ | ---------------------------------------------------- |
| `timeout`    | `number`                      | `8000`             | 单次服务商请求超时（毫秒），**不是**整次轮转的总时限 |
| `startIndex` | `number`                      | `0`                | 每种模式在兼容列表中的起始下标；安全整数在列表内循环 |
| `providers`  | `readonly IpLookupProvider[]` | `defaultProviders` | 按传入顺序替换内置列表                               |

### `plugin.lookupSelf()`

查询远端服务商看到的本机公网出口 IP。

### `plugin.lookupIp(ip: string)`

去除首尾空白后校验并查询指定 IPv4 或 IPv6。两种方法均返回 `Promise<IpLookupResult>`；`plugin.lookup(ip?)` 对应同两条路径。

运行时导出：`IpLookupPlugin`、`IpLookupError`、`createIpLookupPlugin`、`defaultProviders`。类型导出：`IpLookupResult`、`IpLookupProvider`、`IpLookupOptions`、`IpLookupContext`、`IpLookupMode`、`ProviderResponseType`。

</details>

<details>
<summary><strong>返回字段与未知值</strong></summary>

### `IpLookupResult`

| 字段                                                   | 类型       | 含义                                 |
| ------------------------------------------------------ | ---------- | ------------------------------------ |
| `ip`、`provider`                                       | `string`   | 返回的 IP 和服务商标识               |
| `raw`                                                  | `unknown`  | 服务商原始响应，按外部数据处理       |
| `country`、`countryCode`、`region`、`city`、`timezone` | `string?`  | 可选地理信息                         |
| `isp`、`organization`、`asn`                           | `string?`  | 可选网络信息；ASN 不含 `AS` 前缀     |
| `latitude`、`longitude`                                | `number?`  | 可选的近似坐标                       |
| `isProxy`、`isVpn`、`isTor`                            | `boolean?` | 可选的服务商判断，不代表完整风险检查 |

字段可能未提供或为 `undefined`。显式的 `false` 是服务商的判断，缺失表示未知；不要补成 `false` 或据此单独做安全决策。地理信息是估计，不是设备位置。

</details>

<details>
<summary><strong>错误、切换条件与隐私</strong></summary>

### 错误处理

地址语法无效时抛出 `TypeError`，不会触发请求。没有兼容服务商或全部尝试失败时抛出 `IpLookupError`，`reasons` 按顺序记录失败原因（或注明没有兼容服务商）。请求或解析失败、返回无效 IP 会触发切换；仅缺可选字段不会切换。

指定地址会发送给每个尝试的服务商；查询当前公网 IP 时，服务商能看到发起请求的出口 IP。使用前请核对服务商条款、限额与数据处理政策，不建议默认把 `raw` 写入日志。

</details>

## 内置服务商

<details>
<summary><strong>八个适配器及其查询模式</strong></summary>

| 服务商           | 当前公网 IP | 指定 IP | 响应格式 |
| ---------------- | ----------- | ------- | -------- |
| ip.sb            | 支持        | 支持    | JSON     |
| ipwhois          | 支持        | 支持    | JSON     |
| freeipapi        | 支持        | 支持    | JSON     |
| DB-IP            | 支持        | 支持    | JSON     |
| GeoJS            | 不支持      | 支持    | JSON     |
| ipapi.is         | 支持        | 支持    | JSON     |
| ipify            | 支持        | 不支持  | JSON     |
| Cloudflare Trace | 支持        | 不支持  | 文本     |

覆盖范围、限额、可用性和可选字段依来源而异。两种模式各自保留游标，仅有成功结果时推进。

</details>

## 自定义服务商

<details>
<summary><strong>实现类型化的适配器</strong></summary>

下例用 `example.com` 演示接口，请替换为受控服务。服务地址由你配置，不要直接采用调用者传入的任意目标地址。

```ts
import { createIpLookupPlugin } from '@chaeco/ip-lookup'
import type { IpLookupProvider } from '@chaeco/ip-lookup'

const provider: IpLookupProvider = {
  name: 'internal',
  modes: ['ip'],
  responseType: 'json',
  buildUrl: ({ ip }) => {
    const url = new URL('https://example.com/ip')
    url.searchParams.set('address', ip ?? '')
    return url.toString()
  },
  parse: (raw) => {
    const data = raw as { ip?: string; country?: string }
    return { ip: data.ip ?? '', country: data.country, provider: 'internal', raw }
  },
}

const lookup = createIpLookupPlugin({ providers: [provider], timeout: 3000 })
```

</details>

## 开发

<details>
<summary><strong>本地质量检查与打包验证</strong></summary>

```bash
npm ci
npm run format:check
npm run typecheck
npm run lint
npm test
npm run build
npm run check:release
npm run check:package
npm run check:website
```

服务商测试使用模拟响应，Pages 不请求公开查询源。[MIT 许可证](./LICENSE)。

</details>
