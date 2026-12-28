const fs = require('node:fs');
const path = require('node:path');
const { currentRoot, resolve, catchCurPackageJson } = require('../../core/context');

function inputPath(input) {
  if (Array.isArray(input)) return input.map(inputPath);
  if (input && typeof input === 'object') {
    return Object.fromEntries(Object.entries(input).map(([key, item]) => [key, inputPath(item)]));
  }
  if (!input || path.isAbsolute(input)) return input;
  return input.startsWith('.') || fs.existsSync(resolve(input)) ? resolve(input) : input;
}

// 指定根目录时避免从宿主的 package.json 推断外部依赖。
function externalOptions() {
  if (currentRoot() === fs.realpathSync(process.cwd())) return {};
  const manifest = catchCurPackageJson();
  return fs.existsSync(manifest)
    ? { packagePath: manifest }
    : { deps: false, peerDeps: false, optDeps: false };
}

module.exports = { inputPath, externalOptions };
