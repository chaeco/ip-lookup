import { IpLookupSupplement } from './index.js';

/** iplocate 离线补充配置 */
interface IplocateSupplementOptions {
    /** ip-to-country.mmdb 本地路径 */
    countryPath?: string;
    /** ip-to-asn.mmdb 本地路径 */
    asnPath?: string;
}
/**
 * 创建 iplocate 离线数据补充器。
 * 数据来自 https://github.com/iplocate/ip-address-databases ，许可为 CC BY-SA 4.0，
 * 使用处需按要求署名并链接到 IPLocate.io。
 */
declare const iplocateSupplement: (options: IplocateSupplementOptions) => IpLookupSupplement;

export { iplocateSupplement };
export type { IplocateSupplementOptions };
