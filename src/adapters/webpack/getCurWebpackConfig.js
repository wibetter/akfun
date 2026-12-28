function fromProject(type, config, trace) {
  switch (type) {
    case 'dev':
      return require('./webpack.dev.conf')(config, trace);
    case 'lib':
      return require('./webpack.library.conf')(config, trace);
    case 'build':
      return require('./webpack.prod.conf')(config, trace);
    case 'base':
      return require('./webpack.base.conf')({}, config);
    default:
      return {};
  }
}

function getCurWebpackConfig(type, input) {
  const load = require('../../core/config');
  // 兼容直接传给 base 的环境选项。
  if (
    type === 'base' &&
    input &&
    typeof input === 'object' &&
    !(
      'webpack' in input ||
      'settings' in input ||
      'dev' in input ||
      'build' in input ||
      'build2lib' in input
    )
  ) {
    return require('./webpack.base.conf')(input, load());
  }
  return fromProject(type, load(input));
}

module.exports = getCurWebpackConfig;
module.exports.fromProject = fromProject;

// Node 在 ESM 导入 CommonJS 时会主动读取具名导出的 getter。让历史配置对象
// 延迟到第一次访问字段或枚举属性时才初始化，每次取出后仍是一份独立可修改的快照。
function lazyBase() {
  let loaded = false;
  function initialize(target) {
    if (loaded) return;
    Object.assign(target, getCurWebpackConfig('base'));
    loaded = true;
  }
  const traps = {};
  for (const key of [
    'get',
    'set',
    'has',
    'ownKeys',
    'getOwnPropertyDescriptor',
    'defineProperty',
    'deleteProperty',
    'preventExtensions'
  ]) {
    traps[key] = (target, ...args) => {
      initialize(target);
      return Reflect[key](target, ...args);
    };
  }
  return new Proxy({}, traps);
}
Object.defineProperty(module.exports, 'base', { get: lazyBase });
