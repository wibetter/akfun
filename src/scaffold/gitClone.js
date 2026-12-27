const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ora = require('ora');
const { curConsoleTag } = require('../core/context/akfunParams');

// 保留 Node API 的回调约定。使用远端默认分支，不通过 shell 解析参数。
module.exports = function gitClone(gitUrl, dir, callback, consoleTag = curConsoleTag) {
  const target = path.resolve(dir);
  const spinner = ora(`${consoleTag}正在加载项目模板...`).start();
  function finish(error) {
    if (error) {
      spinner.fail(error.message);
      callback(error);
    } else {
      spinner.succeed(`${consoleTag}项目模板加载完成！`);
      callback();
    }
  }

  execFile('git', ['clone', '--', gitUrl, target], (error) => {
    if (error) return finish(error);
    fs.rm(path.join(target, '.git'), { recursive: true, force: true }, finish);
  });
};
