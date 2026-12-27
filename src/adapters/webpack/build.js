const path = require('node:path');
const { promisify } = require('node:util');
const ora = require('ora');
const webpack = require('webpack');
const prepareOutput = require('./prepareOutput');

// Webpack 的单次构建回调在 compiler.close 完成后触发。
const compile = promisify(webpack);

module.exports = async function build(config, options, consoleTag, warnings, outputs) {
  prepareOutput(config, options, outputs);
  const spinner = ora(
    `${consoleTag}开始构建${config.output.library ? 'lib库' : '生产环境的代码'}...`
  ).start();
  try {
    const stats = await compile(config);
    process.stdout.write(
      stats.toString({
        colors: Boolean(process.stdout.isTTY),
        modules: false,
        children: false,
        chunks: false,
        chunkModules: false
      }) + '\n'
    );
    const diagnostics = stats.toJson({ all: false, errors: true, warnings: true });
    warnings.push(...diagnostics.warnings.map((item) => item.message || String(item)));
    if (stats.hasErrors()) {
      const errors = diagnostics.errors.map((item) => item.message || String(item));
      const error = new Error(errors.join('\n') || 'Webpack 构建失败');
      error.errors = errors;
      throw error;
    }
    const files = stats.compilation
      .getAssets()
      .map(({ name }) => path.resolve(config.output.path, name));
    spinner.succeed(`${consoleTag}构建完成。`);
    return files;
  } catch (error) {
    spinner.fail(`${consoleTag}构建失败。`);
    throw error;
  }
};
