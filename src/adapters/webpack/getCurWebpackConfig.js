function fromProject(type, config) {
  switch (type) {
    case 'dev':
      return require('./webpack.dev.conf')(config);
    case 'lib':
      return require('./webpack.library.conf')(config);
    case 'build':
      return require('./webpack.prod.conf')(config);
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
Object.defineProperty(module.exports, 'base', { get: () => getCurWebpackConfig('base') });
