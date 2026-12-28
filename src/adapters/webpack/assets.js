const { isVueProject } = require('../svg');
const { assetsPath, formats } = require('../../core/config/assets');

// oneOf 保证同一请求仅命中一种处理方式。?url 强制生成文件，?inline 强制内联。
function group(test, folder, options, svg = []) {
  const generator = { filename: assetsPath(folder + '/[name].[hash:7][ext]', options) };
  return {
    test,
    oneOf: [
      { resourceQuery: /[?&]url(?:[=&]|$)/, type: 'asset/resource', generator },
      { resourceQuery: /[?&]inline(?:[=&]|$)/, type: 'asset/inline' },
      ...svg,
      { type: 'asset', parser: { dataUrlCondition: { maxSize: 2048 } }, generator }
    ]
  };
}

module.exports = function assetRules(options, vue) {
  const vueOnly = vue?.vue3 && isVueProject();
  const svg = [
    {
      test: /\.svg$/i,
      resourceQuery: /[?&]component(?:[=&]|$)/,
      use: [vueOnly ? require.resolve('./loaders/vueSvg') : require.resolve('@svgr/webpack')]
    }
  ];
  // 兼容 JS/TS 直接导入 SVG 得到 React 组件。Vue 模板、CSS、new URL 总是得到地址。
  if (vue?.vue3 && !vueOnly)
    svg.unshift({
      test: /\.svg$/i,
      issuer: /\.vue$/,
      resourceQuery: /[?&]component(?:[=&]|$)/,
      use: [require.resolve('./loaders/vueSvg')]
    });
  if (!vueOnly)
    svg.push({
      test: /\.svg$/i,
      issuer: /\.[cm]?[jt]sx?$/i,
      dependency: { not: ['url'] },
      use: [require.resolve('@svgr/webpack')]
    });
  return Object.entries(formats).map(([folder, types]) => {
    const test = new RegExp('\\.(' + Object.keys(types).join('|') + ')$', 'i');
    return group(test, folder, options, folder === 'img' ? svg : []);
  });
};
