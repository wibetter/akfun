const ora = require('ora');
const { currentContext, resolve } = require('../context');
const { curConsoleTag } = require('../context/akfunParams');
const { writeSnapshot } = require('../config/snapshot');
const { fromProject } = require('../../adapters/webpack/getCurWebpackConfig');
const { applyOutputPolicy } = require('../../adapters/webpack/prepareOutput');

const targets = { dev: 'dev', build: 'build', lib: 'build2lib' };

function describe(config, manager, diagnostics) {
  const { target } = diagnostics;
  const source = manager.userConfig?.[target];
  diagnostics.root = manager.root;
  diagnostics.configFile = manager.configPath;
  diagnostics.mode = config.mode;
  diagnostics.templates = Object.fromEntries(
    config.plugins
      .filter((plugin) => plugin?.constructor?.name === 'HtmlWebpackPlugin' && plugin.userOptions)
      .map(({ userOptions }) => [userOptions.filename, userOptions.template])
  );
  if (target === 'dev') {
    const dev = manager.getConfig('dev');
    diagnostics.outputSource = 'memory';
    diagnostics.dev = {
      hostname: dev.hostname,
      requestedPort: require('../../dev/server').requestedPort(dev),
      https: Boolean(dev.https),
      ...require('../../dev/updates')(dev)
    };
  } else {
    diagnostics.managedClean = applyOutputPolicy(config, manager.getConfig(target));
    diagnostics.outputSource = source?.output?.path
      ? target + '.output.path'
      : source?.assetsRoot
        ? target + '.assetsRoot'
        : 'default';
  }
  diagnostics.output = {
    directory: target === 'dev' ? null : config.output.path,
    filename: config.output.filename,
    publicPath: config.output.publicPath
  };
}

// 保留历史 JSON 文件名和 Webpack 顶层字段。附加信息仅进入快照，不传给编译器。
module.exports = function inspect(type = 'build', consoleTag) {
  if (!Object.hasOwn(targets, type)) throw new Error('inspect 支持 dev、build 或 lib');
  const tag = consoleTag || curConsoleTag;
  const spinner = ora(`${tag}正在获取当前环境的配置数据...`).start();
  try {
    const project = require('../config')();
    const manager = currentContext().manager;
    const diagnostics = { target: targets[type] };
    const config = fromProject(type, project, diagnostics);
    describe(config, manager, diagnostics);
    const file = resolve('current-akfun-' + diagnostics.target + '-config.js');
    writeSnapshot(file, { ...config, diagnostics });
    spinner.succeed(`${tag}当前配置数据已输出至 ${file}`);
    return file;
  } catch (error) {
    spinner.fail(`${tag}配置导出失败`);
    throw error;
  }
};
