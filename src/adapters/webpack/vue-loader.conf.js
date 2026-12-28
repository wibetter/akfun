const { currentRoot } = require('../../core/context');
// 使用项目实际安装的 Vue 版本。Vue 2 的旧编译器只在对应项目中安装。
module.exports = function getVueLoader() {
  const paths = [currentRoot()];
  let version;
  try {
    version = require(require.resolve('vue/package.json', { paths })).version;
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') return null;
    throw error;
  }

  if (version.startsWith('2.')) {
    const loader = require.resolve('vue-loader', { paths });
    if (!require(require.resolve('vue-loader/package.json', { paths })).version.startsWith('15.')) {
      throw new Error('Vue 2 项目请安装 vue-loader@15 和与 vue 版本相同的 vue-template-compiler');
    }
    const Plugin = require(require.resolve('vue-loader/lib/plugin', { paths }));
    return { loader, plugin: new Plugin() };
  }

  const { VueLoaderPlugin } = require('vue-loader');
  return { loader: require.resolve('vue-loader'), plugin: new VueLoaderPlugin(), vue3: true };
};
