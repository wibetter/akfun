const path = require('node:path');
const fs = require('node:fs');
const { AsyncLocalStorage } = require('node:async_hooks');

const projects = new AsyncLocalStorage();
let legacy;

function createContext(directory = process.cwd()) {
  const root = fs.realpathSync(directory);
  if (!fs.statSync(root).isDirectory()) throw new Error(`项目路径不是目录 ${root}`);
  const context = {
    root,
    resolve: (file) => path.resolve(root, file),
    run: (fn, ...args) => projects.run(context, fn, ...args)
  };
  return context;
}

// 无显式项目时只保留当前目录的兼容视图，任务加载配置时从不复用上次的合并结果。
function currentContext() {
  const active = projects.getStore();
  if (active) return active;
  const root = fs.realpathSync(process.cwd());
  if (legacy?.root !== root) legacy = createContext(root);
  return legacy;
}

const currentRoot = () => currentContext().root;
const resolveToCurrentRoot = (file) => currentContext().resolve(file);
const resolveToCurrentDist = (file, outDir) => path.resolve(currentRoot(), outDir || 'dist', file);
const currentSrc = () => resolveToCurrentRoot('src');
const currentBuild = () => resolveToCurrentRoot('build');
const catchCurPackageJson = () => resolveToCurrentRoot('package.json');

module.exports = {
  createContext,
  currentContext,
  currentRoot,
  resolveToCurrentRoot,
  resolveToCurrentDist,
  resolve: resolveToCurrentRoot,
  currentSrc,
  currentBuild,
  catchCurPackageJson
};
