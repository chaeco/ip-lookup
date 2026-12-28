import { isIP } from 'node:net';
import axios, { AxiosError } from 'axios';
import { c as createResult, t as toStringValue, a as toNumberValue, n as normalizeAsn, b as toBooleanValue, g as getRecord, i as isRecord } from './normalize-BkBjtC5I.js';

/** 解析 ip.sb 返回值 */
const parseIpSb = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(data.country),
        countryCode: toStringValue(data.country_code),
        region: toStringValue(data.region),
        city: toStringValue(data.city),
        isp: toStringValue(data.isp),
        organization: toStringValue(data.organization) ?? toStringValue(data.asn_organization),
        asn: normalizeAsn(data.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        timezone: toStringValue(data.timezone),
        provider: 'ip-sb',
        raw,
    });
};
/** 解析 ipwhois 返回值 */
const parseIpWhois = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(data.country),
        countryCode: toStringValue(data.country_code),
        region: toStringValue(data.region),
        city: toStringValue(data.city),
        isp: toStringValue(data.isp),
        organization: toStringValue(data.org),
        asn: normalizeAsn(data.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        timezone: toStringValue(data.timezone),
        provider: 'ipwhois',
        raw,
    });
};
/** 解析 freeipapi 返回值 */
const parseFreeIpApi = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ipAddress) ?? '',
        country: toStringValue(data.countryName),
        countryCode: toStringValue(data.countryCode),
        region: toStringValue(data.regionName),
        city: toStringValue(data.cityName),
        organization: toStringValue(data.asnOrganization),
        asn: normalizeAsn(data.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        isProxy: toBooleanValue(data.isProxy),
        provider: 'freeipapi',
        raw,
    });
};
/** 解析 DB-IP 返回值 */
const parseDbIp = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ipAddress) ?? '',
        country: toStringValue(data.countryName),
        countryCode: toStringValue(data.countryCode),
        region: toStringValue(data.stateProv),
        city: toStringValue(data.city),
        provider: 'db-ip',
        raw,
    });
};
/** 解析 GeoJS 返回值 */
const parseGeoJs = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(data.country),
        countryCode: toStringValue(data.country_code),
        organization: toStringValue(data.organization_name) ?? toStringValue(data.organization),
        asn: normalizeAsn(data.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        timezone: toStringValue(data.timezone),
        provider: 'geojs',
        raw,
    });
};
/** 解析 ipify 返回值 */
const parseIpify = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        provider: 'ipify',
        raw,
    });
};
/** 解析 Cloudflare trace 返回值 */
const parseCloudflareTrace = (raw) => {
    const text = typeof raw === 'string' ? raw : '';
    const data = Object.fromEntries(text
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => {
        const [key, ...rest] = line.split('=');
        return [key, rest.join('=')];
    }));
    return createResult({
        ip: data.ip ?? '',
        countryCode: data.loc,
        provider: 'cloudflare-trace',
        raw,
    });
};
/** 解析 ipapi.is 返回值 */
const parseIpApiIs = (raw) => {
    const data = isRecord(raw) ? raw : {};
    const location = getRecord(data, 'location');
    const asn = getRecord(data, 'asn');
    const company = getRecord(data, 'company');
    const risk = getRecord(data, 'risk');
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(location?.country),
        countryCode: toStringValue(location?.country_code),
        region: toStringValue(location?.state),
        city: toStringValue(location?.city),
        organization: toStringValue(company?.name) ?? toStringValue(asn?.org),
        asn: normalizeAsn(asn?.asn),
        latitude: toNumberValue(location?.latitude),
        longitude: toNumberValue(location?.longitude),
        timezone: toStringValue(location?.timezone),
        isProxy: toBooleanValue(risk?.is_proxy),
        isVpn: toBooleanValue(risk?.is_vpn),
        isTor: toBooleanValue(risk?.is_tor),
        provider: 'ipapi-is',
        raw,
    });
};
/** 解析 country.is 返回值 */
const parseCountryIs = (raw) => {
    const data = isRecord(raw) ? raw : {};
    const location = getRecord(data, 'location');
    const asn = getRecord(data, 'asn');
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        countryCode: toStringValue(data.country),
        region: toStringValue(data.subdivision),
        city: toStringValue(data.city),
        organization: toStringValue(asn?.organization),
        asn: normalizeAsn(asn?.number),
        latitude: toNumberValue(location?.latitude),
        longitude: toNumberValue(location?.longitude),
        timezone: toStringValue(location?.time_zone),
        provider: 'country-is',
        raw,
    });
};
/** 解析 ipwho.is 返回值 */
const parseIpWhoIs = (raw) => {
    const data = isRecord(raw) ? raw : {};
    if (data.success === false) {
        throw new Error(toStringValue(data.message) ?? 'IP 查询失败');
    }
    const connection = getRecord(data, 'connection');
    const timezone = getRecord(data, 'timezone');
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(data.country),
        countryCode: toStringValue(data.country_code),
        region: toStringValue(data.region),
        city: toStringValue(data.city),
        isp: toStringValue(connection?.isp),
        organization: toStringValue(connection?.org),
        asn: normalizeAsn(connection?.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        timezone: toStringValue(timezone?.id),
        provider: 'ipwho-is',
        raw,
    });
};
/** 解析 ipquery.io 返回值 */
const parseIpQuery = (raw) => {
    const data = isRecord(raw) ? raw : {};
    const isp = getRecord(data, 'isp');
    const location = getRecord(data, 'location');
    const risk = getRecord(data, 'risk');
    const countryCode = toStringValue(location?.country_code);
    const organization = toStringValue(isp?.org);
    const ispName = toStringValue(isp?.isp);
    if (!countryCode && !organization && !ispName) {
        throw new Error('响应缺少位置或网络信息');
    }
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(location?.country),
        countryCode,
        region: toStringValue(location?.state),
        city: toStringValue(location?.city),
        isp: ispName,
        organization,
        asn: normalizeAsn(isp?.asn),
        latitude: toNumberValue(location?.latitude),
        longitude: toNumberValue(location?.longitude),
        timezone: toStringValue(location?.timezone),
        isProxy: toBooleanValue(risk?.is_proxy),
        isVpn: toBooleanValue(risk?.is_vpn),
        isTor: toBooleanValue(risk?.is_tor),
        provider: 'ipquery',
        raw,
    });
};
/** 解析 ident.me 返回值 */
const parseIdentMe = (raw) => {
    const data = isRecord(raw) ? raw : {};
    return createResult({
        ip: toStringValue(data.ip) ?? '',
        country: toStringValue(data.country),
        countryCode: toStringValue(data.cc),
        city: toStringValue(data.city),
        organization: toStringValue(data.aso),
        asn: normalizeAsn(data.asn),
        latitude: toNumberValue(data.latitude),
        longitude: toNumberValue(data.longitude),
        timezone: toStringValue(data.tz),
        provider: 'ident-me',
        raw,
    });
};
/** 默认 IP 查询 Provider 列表 */
const defaultProviders = [
    {
        name: 'ip-sb',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => `https://api.ip.sb/geoip/${context.ip ?? ''}`,
        parse: parseIpSb,
    },
    {
        name: 'ipwhois',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => `https://ipwhois.app/json/${context.ip ?? ''}?format=json`,
        parse: parseIpWhois,
    },
    {
        name: 'freeipapi',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => `https://freeipapi.com/api/json${context.ip ? `/${context.ip}` : ''}`,
        parse: parseFreeIpApi,
    },
    {
        name: 'db-ip',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => `https://api.db-ip.com/v2/free/${context.ip ?? 'self'}`,
        parse: parseDbIp,
    },
    {
        name: 'geojs',
        modes: ['ip'],
        responseType: 'json',
        buildUrl: (context) => `https://get.geojs.io/v1/ip/geo/${context.ip}.json`,
        parse: parseGeoJs,
    },
    {
        name: 'ipapi-is',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => `https://api.ipapi.is${context.ip ? `?ip=${context.ip}` : ''}`,
        parse: parseIpApiIs,
    },
    {
        name: 'ipify',
        modes: ['self'],
        responseType: 'json',
        buildUrl: () => 'https://api.ipify.org?format=json',
        parse: parseIpify,
    },
    {
        name: 'cloudflare-trace',
        modes: ['self'],
        responseType: 'text',
        buildUrl: () => 'https://1.1.1.1/cdn-cgi/trace',
        parse: parseCloudflareTrace,
    },
    {
        name: 'country-is',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => context.ip
            ? `https://api.country.is/${context.ip}?fields=city,continent,subdivision,postal,location,asn`
            : 'https://api.country.is/?fields=city,continent,subdivision,postal,location,asn',
        parse: parseCountryIs,
    },
    {
        name: 'ipwho-is',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => context.ip ? `https://ipwho.is/${context.ip}` : 'https://ipwho.is/',
        parse: parseIpWhoIs,
    },
    {
        name: 'ipquery',
        modes: ['self', 'ip'],
        responseType: 'json',
        buildUrl: (context) => context.ip ? `https://api.ipquery.io/${context.ip}` : 'https://api.ipquery.io/?format=json',
        parse: parseIpQuery,
    },
    {
        name: 'ident-me',
        modes: ['self'],
        responseType: 'json',
        buildUrl: () => 'https://ident.me/json',
        parse: parseIdentMe,
    },
];

/** IP 查询错误 */
class IpLookupError extends Error {
    /** 查询失败详情 */
    reasons;
    constructor(reasons) {
        super(`所有 IP 查询源均失败：${reasons.join('；')}`);
        this.name = 'IpLookupError';
        this.reasons = reasons;
    }
}
/** IP 查询插件 */
class IpLookupPlugin {
    /** HTTP 客户端 */
    http;
    /** Provider 列表 */
    providers;
    /** 查询模式各自持有其兼容服务商列表的下一次下标。 */
    cursors;
    /** 可选的结果补充器 */
    supplement;
    constructor(options = {}) {
        this.providers = [...(options.providers ?? defaultProviders)];
        this.supplement = options.supplement;
        const startIndex = options.startIndex ?? 0;
        const cursor = Number.isSafeInteger(startIndex) ? startIndex : 0;
        this.cursors = { self: cursor, ip: cursor };
        this.http = axios.create({
            timeout: options.timeout ?? 8000,
            maxRedirects: 3,
            headers: {
                Accept: 'application/json,text/plain,*/*',
                'User-Agent': 'ChaecoIpLookup (+https://github.com/chaeco/ip-lookup)',
            },
        });
    }
    /** 查询当前公网 IP 信息 */
    lookupSelf() {
        return this.lookup();
    }
    /** 查询指定 IP 信息 */
    lookupIp(ip) {
        return this.lookup(ip);
    }
    /** 查询 IP 信息并自动轮转可用 Provider */
    async lookup(ip) {
        const requestedIp = ip?.trim();
        if (requestedIp !== undefined && !isIP(requestedIp)) {
            throw new TypeError('请输入有效的 IPv4 或 IPv6 地址');
        }
        const mode = requestedIp === undefined ? 'self' : 'ip';
        const providers = this.providers.filter((provider) => provider.modes.includes(mode));
        const reasons = [];
        const count = providers.length;
        if (count === 0)
            throw new IpLookupError(['没有支持当前查询模式的服务商']);
        const start = ((this.cursors[mode] % count) + count) % count;
        let normalized;
        for (let offset = 0; offset < count; offset++) {
            const index = (start + offset) % count;
            const provider = providers[index];
            try {
                const raw = await this.fetchProvider(provider, requestedIp);
                const result = provider.parse(raw, { ip: requestedIp });
                const resultIp = typeof result?.ip === 'string' ? result.ip.trim() : '';
                if (!isIP(resultIp))
                    throw new Error('响应未包含有效的 IP 地址');
                this.cursors[mode] = (index + 1) % count;
                normalized = { ...result, ip: resultIp };
                break;
            }
            catch (error) {
                reasons.push(`${provider.name}: ${this.getErrorMessage(error)}`);
            }
        }
        if (normalized === undefined)
            throw new IpLookupError(reasons);
        return this.supplement ? await this.supplement.enrich(normalized) : normalized;
    }
    /** 请求单个 Provider */
    async fetchProvider(provider, ip) {
        const response = await this.http.get(provider.buildUrl({ ip }), {
            responseType: provider.responseType === 'text' ? 'text' : 'json',
            transformResponse: provider.responseType === 'text' ? [(data) => data] : undefined,
        });
        return response.data;
    }
    /** 获取错误信息 */
    getErrorMessage(error) {
        if (error instanceof AxiosError) {
            return error.response?.status ? `HTTP ${error.response.status}` : error.message;
        }
        if (error instanceof Error) {
            return error.message;
        }
        return '未知错误';
    }
}
/** 创建 IP 查询插件 */
const createIpLookupPlugin = (options = {}) => new IpLookupPlugin(options);

export { IpLookupError, IpLookupPlugin, createIpLookupPlugin, defaultProviders };
//# sourceMappingURL=index.js.map
