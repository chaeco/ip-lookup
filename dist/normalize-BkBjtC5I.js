/** 判断是否为对象字典 */
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
/** 转换为字符串 */
const toStringValue = (value) => {
    if (typeof value === 'string' && value.length > 0) {
        return value;
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value.toString();
    }
    return undefined;
};
/** 转换为数字 */
const toNumberValue = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.length > 0) {
        const numberValue = Number(value);
        return Number.isFinite(numberValue) ? numberValue : undefined;
    }
    return undefined;
};
/** 转换为布尔值 */
const toBooleanValue = (value) => {
    if (typeof value === 'boolean') {
        return value;
    }
    return undefined;
};
/** 读取嵌套对象 */
const getRecord = (record, key) => {
    const value = record[key];
    return isRecord(value) ? value : undefined;
};
/** 标准化 ASN */
const normalizeAsn = (value) => {
    const asn = toStringValue(value);
    return asn?.replace(/^AS/i, '');
};
/** 创建统一返回值 */
const createResult = (result) => result;

export { toNumberValue as a, toBooleanValue as b, createResult as c, getRecord as g, isRecord as i, normalizeAsn as n, toStringValue as t };
//# sourceMappingURL=normalize-BkBjtC5I.js.map
