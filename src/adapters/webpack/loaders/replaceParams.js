// 替换顺序、正则与 String.replace 的捕获组语义和原 loader 一致。
// 所有输入均来自本次构建配置，loader 不读取命令行或进程状态。
module.exports = function replaceParams(source, map, meta) {
  const { rules } = this.getOptions();
  for (const [pattern, value] of rules) {
    source = source.replace(new RegExp(pattern, 'g'), value);
  }
  this.callback(null, source, map, meta);
};
