const path = require('node:path');
const { currentRoot } = require('../../core/context');
const { contains, realPath } = require('../../core/build/outputs');

// inspect 和实际编译共用同一套写入策略。生成配置时无需接触磁盘或创建写锁。
function applyOutputPolicy(config, env) {
  const { output } = config;
  const clean = output.clean ?? path.resolve(output.path) === path.resolve(env.assetsRoot);
  config.optimization.emitOnErrors = false;
  // 关闭 Webpack 的目录级清理，交给产物管理器执行 keep 和 dry 约定。
  output.clean = false;
  return clean;
}

module.exports = function prepareOutput(config, env, outputs) {
  if (!config.entry || !Object.keys(config.entry).length)
    throw new Error('没有找到构建入口，请检查 entry 或 src/pages');
  const { output } = config;
  const dir = path.resolve(output.path);
  const project = currentRoot();
  const realDir = realPath(dir);
  if (contains(realDir, project) || contains(realPath(path.join(project, 'src')), realDir)) {
    throw new Error(`构建输出目录与项目或源码目录重叠 ${dir}`);
  }
  const subdir = path.resolve(dir, env.assetsSubDirectory || '.');
  if (!contains(dir, subdir)) throw new Error('assetsSubDirectory 必须位于输出目录内');
  const clean = applyOutputPolicy(config, env);
  config.plugins.push({
    apply(compiler) {
      compiler.hooks.emit.tapPromise(
        { name: 'AKFunOutputs', stage: Number.MAX_SAFE_INTEGER },
        (compilation) => {
          const files = compilation.getAssets().map((asset) => asset.name.split('?')[0]);
          return outputs.prepare(compilation.getPath(output.path, {}), files, clean);
        }
      );
    }
  });
};
module.exports.applyOutputPolicy = applyOutputPolicy;
