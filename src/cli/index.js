/**
 * 命令式参数识别
 */
const figlet = require('figlet'); // 用于输出图形文字
const yargs = require('yargs'); // 命令行工具
const chalk = require('chalk'); // 带样式的log输出
const init = require('../scaffold');
const { templates, types } = init;
// akfun的package文件
const akfunPackage = require('../../package.json');

const titleTip = function (msg) {
  return chalk.green(chalk.bold(msg));
};

// 脚手架名字输出
const bigTip = figlet.textSync('AKFun', {
  font: 'Lean'
});

console.log(chalk.green(bigTip));
console.log(chalk.green(`当前版本：v${akfunPackage.version}.\n`));

yargs
  .option('env', { type: 'string', requiresArg: true, description: '选择 envParams 中的替换环境' })
  .command(
    'init',
    '创建一个项目',
    (command) =>
      command
        .option('type', { alias: 't', type: 'string', choices: types, describe: '项目模板' })
        .option('dir', { alias: 'd', type: 'string', describe: '项目目录' })
        .option('name', { alias: 'n', type: 'string', describe: '项目包名，默认从目录名生成' }),
    async ({ type, dir, name }) => {
      if (!type || !dir) {
        const { select, input } = await import('@inquirer/prompts');
        type ||= await select({
          message: '请选择项目模板',
          choices: Object.entries(templates).map(([value, template]) => ({
            name: template.label,
            value
          }))
        });
        dir ||= await input({ message: '请输入项目目录', default: 'akfunProject' });
      }
      await init(type, dir, name);
    }
  )
  .command(
    'config init',
    '初始化AKFun配置文件',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 config init').alias('h', 'help');
    },
    () => {
      require('../scaffold/akfunConfigInit')('akfun.config.js');
    }
  )
  .command(
    'dev',
    '开启本地调试模式',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 dev').alias('h', 'help');
    },
    async () => {
      const service = await require('../dev')();
      const stop = () => {
        process.off('SIGINT', stop);
        process.off('SIGTERM', stop);
        service.close().catch((error) => {
          console.error(error.message);
          process.exitCode = 1;
        });
      };
      process.once('SIGINT', stop);
      process.once('SIGTERM', stop);
    }
  )
  .command(
    'build',
    '构建生产环境代码',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 build').alias('h', 'help');
    },
    () => {
      return require('../core/build').build('prod');
    }
  )
  .command(
    'build2lib',
    '构建 Library 库（UMD 模块）',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 build2lib').alias('h', 'help');
    },
    () => {
      return require('../core/build').build('lib'); // 构建library
    }
  )
  .command(
    'build2esm',
    '构建 ESM 模块',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 build2esm').alias('h', 'help');
    },
    () => {
      return require('../core/build').build2esm();
    }
  )
  .command(
    'build2node',
    '构建 Node 模块',
    (yargs) => {
      yargs.usage(titleTip('Usage') + ': $0 build2node').alias('h', 'help');
    },
    () => {
      return require('../core/build').build2node();
    }
  )
  .command(
    'inspect',
    '输出当前配置文件',
    (yargs) => {
      yargs
        .usage(titleTip('Usage') + ': $0 inspect')
        .option('type', {
          alias: 't',
          describe: '环境类型（本地调试环境/生产环境/library构建环境）',
          default: 'build'
        })
        .alias('h', 'help');
    },
    (argv) => {
      require('../core/build').inspect(argv.type);
    }
  )
  .alias('h', 'help')
  .alias('v', 'version')
  .help()
  .updateStrings({
    'Usage:': titleTip('Usage:'),
    'Commands:': titleTip('Commands:'),
    'Options:': titleTip('Options:')
  })
  .parseAsync()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
