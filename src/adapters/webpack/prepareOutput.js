const { currentRoot } = require('../../core/context');
const fs = require('node:fs');
const path = require('node:path');

function contains(parent, child) {
  const relative = path.relative(parent, child);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

function realPath(dir) {
  if (fs.existsSync(dir)) return fs.realpathSync(dir);
  const parent = path.dirname(dir);
  if (dir === parent) throw new Error(`找不到输出路径所在的目录 ${dir}`);
  return path.join(realPath(parent), path.basename(dir));
}

// CleanPlugin 只在 Webpack 确认可以输出时清理，不能在编译前递归删除目录。
module.exports = function prepareOutput(config, env) {
  if (!config.entry || !Object.keys(config.entry).length) {
    throw new Error('没有找到构建入口，请检查 entry 或 src/pages');
  }

  const { output } = config;
  const dir = path.resolve(output.path);
  const project = currentRoot();
  const realDir = realPath(dir);
  if (contains(realDir, project) || contains(realPath(path.join(project, 'src')), realDir)) {
    throw new Error(`构建输出目录与项目或源码目录重叠 ${dir}`);
  }

  config.optimization.emitOnErrors = false;
  // 自定义 output.path 不代表用户授权清空该目录。
  if (output.clean !== undefined || dir !== path.resolve(env.assetsRoot)) return;
  const subdir = path.resolve(dir, env.assetsSubDirectory || '.');
  if (!contains(dir, subdir)) throw new Error('assetsSubDirectory 必须位于输出目录内');
  output.clean =
    subdir === dir
      ? true
      : {
          keep: (file) => !contains(subdir, path.resolve(dir, file))
        };
};
