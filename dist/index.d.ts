import { I as IpLookupOptions, a as IpLookupResult, b as IpLookupProvider } from './types-LlRI4iMq.js';
export { c as IpLookupContext, d as IpLookupMode, e as IpLookupSupplement, P as ProviderResponseType } from './types-LlRI4iMq.js';

/** IP 查询错误 */
declare class IpLookupError extends Error {
    /** 查询失败详情 */
    readonly reasons: readonly string[];
    constructor(reasons: readonly string[]);
}
/** IP 查询插件 */
declare class IpLookupPlugin {
    /** HTTP 客户端 */
    private readonly http;
    /** Provider 列表 */
    private readonly providers;
    /** 查询模式各自持有其兼容服务商列表的下一次下标。 */
    private readonly cursors;
    /** 可选的结果补充器 */
    private readonly supplement?;
    constructor(options?: IpLookupOptions);
    /** 查询当前公网 IP 信息 */
    lookupSelf(): Promise<IpLookupResult>;
    /** 查询指定 IP 信息 */
    lookupIp(ip: string): Promise<IpLookupResult>;
    /** 查询 IP 信息并自动轮转可用 Provider */
    lookup(ip?: string): Promise<IpLookupResult>;
    /** 请求单个 Provider */
    private fetchProvider;
    /** 获取错误信息 */
    private getErrorMessage;
}
/** 创建 IP 查询插件 */
declare const createIpLookupPlugin: (options?: IpLookupOptions) => IpLookupPlugin;

/** 默认 IP 查询 Provider 列表 */
declare const defaultProviders: readonly IpLookupProvider[];

export { IpLookupError, IpLookupOptions, IpLookupPlugin, IpLookupProvider, IpLookupResult, createIpLookupPlugin, defaultProviders };
