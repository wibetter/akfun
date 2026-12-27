const { currentRoot } = require('../context');
// 每次构建独立创建配置。内置插件从 AKFun 解析，用户插件仍从项目解析。
module.exports = function createBabelConfig({ jsxRuntime = 'classic', babelPlugins } = {}) {
  const plugins = [
    require.resolve('@babel/plugin-transform-runtime'),
    [require.resolve('@babel/plugin-proposal-decorators'), { legacy: true }],
    require.resolve('@babel/plugin-proposal-function-sent'),
    require.resolve('@babel/plugin-transform-export-namespace-from'),
    require.resolve('@babel/plugin-transform-numeric-separator'),
    require.resolve('@babel/plugin-proposal-throw-expressions'),
    require.resolve('@babel/plugin-syntax-dynamic-import'),
    require.resolve('@babel/plugin-syntax-import-meta'),
    [require.resolve('@babel/plugin-transform-class-properties'), { loose: true }],
    require.resolve('@babel/plugin-transform-json-strings'),
    require.resolve('@babel/plugin-transform-optional-chaining'),
    require.resolve('@babel/plugin-transform-nullish-coalescing-operator')
  ];
  if (Array.isArray(babelPlugins)) plugins.push(...babelPlugins);
  if (typeof babelPlugins === 'function') babelPlugins(plugins);

  return {
    cwd: currentRoot(),
    presets: [
      [require.resolve('@babel/preset-env'), { loose: true, modules: false }],
      [require.resolve('@babel/preset-react'), { runtime: jsxRuntime }],
      require.resolve('@babel/preset-typescript')
    ],
    plugins
  };
};
