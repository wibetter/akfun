const deepMerge = require('deepmerge');

// 扩展实例、RegExp、Buffer 等保留原型。数组整体替换，不把项目传入的数组暴露给适配器修改。
module.exports = (defaults, config) =>
  deepMerge(defaults, config, {
    isMergeableObject(value) {
      if (!value || typeof value !== 'object') return false;
      const proto = Object.getPrototypeOf(value);
      return Array.isArray(value) || proto === Object.prototype || proto === null;
    },
    arrayMerge: (_, source) => source.slice()
  });
