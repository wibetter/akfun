// 保留历史工具导出，统一类型判断以兼容跨 realm 数值和对象。
const tagged = (type) => (value) =>
  Object.prototype.toString.call(value) === '[object ' + type + ']';
module.exports = {
  isURL: (value) => /^https?:\/\//.test(value),
  isString: tagged('String'),
  isNumber: tagged('Number'),
  isBoolean: tagged('Boolean'),
  isArray: Array.isArray,
  isObject: tagged('Object'),
  isFunction: (value) => typeof value === 'function'
};
