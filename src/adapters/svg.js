const { currentRoot } = require('../core/context');

function packageVersion(name) {
  try {
    return require(require.resolve(name + '/package.json', { paths: [currentRoot()] })).version;
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
  }
}

// 混合工程的 JS/TS 保留既有 React 导入，Vue 单文件组件通过 issuer 单独匹配。
function isVueProject() {
  return packageVersion('vue')?.startsWith('3.') && !packageVersion('react');
}

function vueSvg(source, filename) {
  const { compileTemplate } = require('@vue/compiler-sfc');
  const { code, errors } = compileTemplate({
    source,
    filename,
    id: 'akfun-svg',
    transformAssetUrls: false
  });
  if (errors.length) throw new Error(errors.map((e) => e.message || e).join('\n'));
  return code + '\nexport default { render };';
}
module.exports = { isVueProject, vueSvg };
