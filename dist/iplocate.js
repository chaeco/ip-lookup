import { readFileSync } from 'node:fs';
import { Reader } from 'mmdb-lib';
import { t as toStringValue, n as normalizeAsn } from './normalize-BkBjtC5I.js';

/** 读取本地 MMDB 文件 */
const loadReader = (path) => new Reader(readFileSync(path));
/** 读取指定 IP 的记录 */
const lookupRecord = (reader, ip) => {
    if (!reader)
        return undefined;
    return reader.get(ip) ?? undefined;
};
/**
 * 创建 iplocate 离线数据补充器。
 * 数据来自 https://github.com/iplocate/ip-address-databases ，许可为 CC BY-SA 4.0，
 * 使用处需按要求署名并链接到 IPLocate.io。
 */
const iplocateSupplement = (options) => {
    if (!options.countryPath && !options.asnPath) {
        throw new Error('至少需要提供 countryPath 或 asnPath 之一');
    }
    const countryReader = options.countryPath ? loadReader(options.countryPath) : undefined;
    const asnReader = options.asnPath ? loadReader(options.asnPath) : undefined;
    return {
        enrich(result) {
            const country = lookupRecord(countryReader, result.ip);
            const asn = lookupRecord(asnReader, result.ip);
            const next = { ...result };
            if (next.country === undefined) {
                const value = toStringValue(country?.country_name);
                if (value !== undefined)
                    next.country = value;
            }
            if (next.countryCode === undefined) {
                const value = toStringValue(country?.country_code) ?? toStringValue(asn?.country_code);
                if (value !== undefined)
                    next.countryCode = value;
            }
            if (next.asn === undefined) {
                const value = normalizeAsn(asn?.asn);
                if (value !== undefined)
                    next.asn = value;
            }
            if (next.organization === undefined) {
                const value = toStringValue(asn?.org) ?? toStringValue(asn?.name);
                if (value !== undefined)
                    next.organization = value;
            }
            return next;
        },
    };
};

export { iplocateSupplement };
//# sourceMappingURL=iplocate.js.map
