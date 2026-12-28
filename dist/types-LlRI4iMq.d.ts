/** IP 查询模式 */
type IpLookupMode = 'self' | 'ip';
/** 请求响应类型 */
type ProviderResponseType = 'json' | 'text';
/** IP 查询统一返回值 */
interface IpLookupResult {
    /** IP 地址 */
    ip: string;
    /** 国家或地区名称 */
    country?: string;
    /** 国家或地区代码 */
    countryCode?: string;
    /** 省份或州 */
    region?: string;
    /** 城市 */
    city?: string;
    /** 运营商 */
    isp?: string;
    /** 组织名称 */
    organization?: string;
    /** ASN 编号 */
    asn?: string;
    /** 纬度 */
    latitude?: number;
    /** 经度 */
    longitude?: number;
    /** 时区 */
    timezone?: string;
    /** 是否代理 */
    isProxy?: boolean;
    /** 是否 VPN */
    isVpn?: boolean;
    /** 是否 Tor */
    isTor?: boolean;
    /** 命中的服务商 */
    provider: string;
    /** 原始返回数据 */
    raw: unknown;
}
/** Provider 请求上下文 */
interface IpLookupContext {
    /** 查询 IP，不传表示查询当前公网 IP */
    ip?: string;
}
/** Provider 适配器 */
interface IpLookupProvider {
    /** Provider 唯一名称 */
    name: string;
    /** 支持的查询模式 */
    modes: readonly IpLookupMode[];
    /** 响应类型 */
    responseType: ProviderResponseType;
    /** 构建请求地址 */
    buildUrl: (context: IpLookupContext) => string;
    /** 解析统一返回值 */
    parse: (raw: unknown, context: IpLookupContext) => IpLookupResult;
}
/** 查询结果补充器 */
interface IpLookupSupplement {
    /** 在服务商返回有效 IP 后补齐缺失字段，不覆盖已有值 */
    enrich: (result: IpLookupResult) => IpLookupResult | Promise<IpLookupResult>;
}
/** 查询插件配置 */
interface IpLookupOptions {
    /** 请求超时时间，单位毫秒 */
    timeout?: number;
    /** 每种查询模式在其兼容服务商列表中的初始下标（从 0 开始） */
    startIndex?: number;
    /** 自定义 Provider 列表 */
    providers?: readonly IpLookupProvider[];
    /** 查询成功后的可选补充器，只补齐缺失字段 */
    supplement?: IpLookupSupplement;
}

export type { IpLookupOptions as I, ProviderResponseType as P, IpLookupResult as a, IpLookupProvider as b, IpLookupContext as c, IpLookupMode as d, IpLookupSupplement as e };
