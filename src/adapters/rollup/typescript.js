const { currentRoot } = require('../../core/context');
const { configFile } = require('../../core/build/typescript');

module.exports = function transpile(config, target) {
  const file = configFile(config, target);
  const ts = require('typescript');
  if (!file) {
    // 无 tsconfig 时也只处理本次 Rollup 依赖图，不扫描宿主工程。
    return {
      name: 'akfun-transpile-typescript',
      transform(source, id) {
        if (!/\.[cm]?tsx?$/.test(id)) return null;
        const { outputText } = ts.transpileModule(source, {
          fileName: id,
          compilerOptions: {
            target: ts.ScriptTarget.ES2020,
            module: ts.ModuleKind.ESNext,
            jsx: ts.JsxEmit.ReactJSX
          }
        });
        return { code: outputText, map: null };
      }
    };
  }
  return require('@rollup/plugin-typescript')({
    tsconfig: file,
    filterRoot: currentRoot(),
    compilerOptions: {
      noCheck: true,
      noEmit: false,
      emitDeclarationOnly: false,
      declaration: false,
      declarationMap: false,
      declarationDir: undefined,
      outDir: undefined,
      composite: false,
      incremental: false,
      tsBuildInfoFile: undefined
    }
  });
};
