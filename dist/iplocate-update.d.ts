/** iplocate 数据库更新配置 */
interface IplocateUpdateOptions {
    /** 数据库保存目录，默认当前工作目录 */
    directory?: string;
    /** 是否更新国家数据库，默认 true */
    country?: boolean;
    /** 是否更新 ASN 数据库，默认 true */
    asn?: boolean;
    /** 单次请求超时（毫秒），默认 600000 */
    timeout?: number;
    /** 覆盖下载源基础地址 */
    baseUrl?: string;
}
/** 单个数据库更新结果 */
interface IplocateUpdateResult {
    /** 数据库标识 */
    name: 'country' | 'asn';
    /** 本地完整路径 */
    path: string;
    /** updated 表示已下载替换，unchanged 表示远端未变化 */
    status: 'updated' | 'unchanged';
    /** 当前远端 ETag（若有） */
    etag?: string;
    /** 本地文件大小（字节） */
    bytes: number;
}
/** CLI 输出接口 */
interface IplocateCliIo {
    stdout: (message: string) => void;
    stderr: (message: string) => void;
}
/**
 * 检查并更新本地 IPLocate MMDB 数据库。
 * 通过 ETag 条件请求跳过未变化的文件；新文件先写临时文件并校验，再原子替换，失败时保留旧文件。
 */
declare const updateIplocateDatabases: (options?: IplocateUpdateOptions) => Promise<IplocateUpdateResult[]>;
/** 运行更新 CLI，返回进程退出码 */
declare const runIplocateUpdateCli: (argv: readonly string[], io?: IplocateCliIo) => Promise<number>;

export { runIplocateUpdateCli, updateIplocateDatabases };
export type { IplocateCliIo, IplocateUpdateOptions, IplocateUpdateResult };
