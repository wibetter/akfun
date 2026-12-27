// CLI 与 Node API 共用调度。一次构建的配置、编译、写盘、关闭均包含在 Promise 内。
const { Outputs } = require('./outputs');
const { performance } = require('node:perf_hooks');
const { currentContext } = require('../context');
const params = require('../context/akfunParams');
const checkVersions = require('../../shared/check-versions');

function run(target, input, tag, callback) {
  return currentContext().run(async () => {
    const start = performance.now();
    const result = { target, files: [], warnings: [], errors: [], durationMs: 0 };
    try {
      checkVersions();
      const config = require('../config')(input);
      const options = config[target];
      if (!options) throw new Error(`请在 akfun 配置中提供 ${target} 配置`);
      const label = tag || params.curConsoleTag;
      const typescript = require('./typescript');
      const declarations = typescript.check(config, target);
      let files;
      const outputs = new Outputs(target);
      try {
        if (target === 'build' || target === 'build2lib') {
          const type = target === 'build2lib' ? 'lib' : 'build';
          const adapter = require('../../adapters/webpack/getCurWebpackConfig');
          const webpackConfig = adapter.fromProject(type, config);
          files = await require('../../adapters/webpack/build')(
            webpackConfig,
            options,
            label,
            result.warnings,
            outputs
          );
        } else {
          const createConfig =
            target === 'build2node'
              ? require('../../adapters/rollup/rollup.node.config')
              : require('../../adapters/rollup/rollup.config');
          options.format ||= target === 'build2node' ? 'cjs' : 'esm';
          files = await require('../../adapters/rollup/build')(
            config,
            options,
            createConfig(config, options),
            label,
            result.warnings,
            outputs
          );
        }
        files.push(...(await typescript.writeDeclarations(declarations, outputs)));
        outputs.commit();
      } finally {
        outputs.close();
      }
      result.files = [...new Set(files)].sort();
      result.durationMs = performance.now() - start;
      if (callback) await callback(options, result);
      return result;
    } catch (cause) {
      const error =
        cause instanceof Error && Object.isExtensible(cause)
          ? cause
          : new Error(String(cause), { cause });
      result.durationMs = performance.now() - start;
      result.errors =
        Array.isArray(error.errors) && error.errors.length
          ? error.errors.map((e) => e.message || String(e))
          : [error.message];
      error.result = result;
      throw error;
    }
  });
}

function build(type, config, tag, callback) {
  if (typeof tag === 'function' && !callback) return build(type, config, undefined, tag);
  return run(type === 'lib' ? 'build2lib' : 'build', config, tag, callback);
}
function build2esm(config, tag) {
  return run('build2esm', config, tag);
}
function build2node(config, tag) {
  return run('build2node', config, tag);
}
function inspect(type, tag) {
  return require('./inspect')(type, tag);
}
module.exports = { build, build2esm, build2node, inspect };
