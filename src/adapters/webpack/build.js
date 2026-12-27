const ora = require('ora');
const prepareOutput = require('./prepareOutput');
const chalk = require('chalk');
const webpack = require('webpack');

// 编译器只接收已生成的 Webpack 配置和本次任务的输出选项。
module.exports = function compile(webpackConfig, curEnvConfig, consoleTag, callbackFunc) {
  const spinner = ora(
    `${consoleTag}开始构建${webpackConfig.output.library ? 'lib库' : '生产环境的代码'}...`
  );
  prepareOutput(webpackConfig, curEnvConfig);
  spinner.start();
  webpack(webpackConfig, (err, stats) => {
    spinner.stop();
    if (err) throw err;
    process.stdout.write(
      `${stats.toString({
        colors: true,
        modules: false,
        children: false,
        chunks: false,
        chunkModules: false
      })}\n\n`
    );

    if (stats.hasErrors()) {
      console.log(chalk.red('  构建失败.\n'));
      process.exit(1);
    }

    console.log(chalk.cyan('  构建完成.\n'));

    // 如果用户传入了回调函数，则执行回调函数
    if (callbackFunc) {
      callbackFunc(curEnvConfig);
    }
  });
};
