// 保持函数引用稳定，只在调用时进入构建调度。
function build(type, config, tag, callback) {
  return require('../core/build').build(type, config, tag, callback);
}

function build2esm(config, tag) {
  return require('../core/build').build2esm(config, tag);
}

function build2node(config, tag) {
  return require('../core/build').build2node(config, tag);
}

function inspect(type, tag) {
  return require('../core/build').inspect(type, tag);
}

module.exports = { build, build2esm, build2node, inspect };
