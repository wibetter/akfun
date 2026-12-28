const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const akfun = require('../../package.json');

const root = path.join(__dirname, 'templates');
const react = { react: '^19.3.1', 'react-dom': '^19.3.1' };
const templates = {
  react: { label: 'React', dependencies: react },
  'react-ts': {
    label: 'React + TypeScript',
    dependencies: react,
    devDependencies: {
      '@types/react': '^19.3.4',
      '@types/react-dom': '^19.3.0',
      typescript: akfun.dependencies.typescript
    }
  },
  vue: { label: 'Vue 3', dependencies: { vue: akfun.dependencies['@vue/compiler-sfc'] } },
  library: { label: 'JavaScript 库（UMD / ESM / CommonJS）' }
};

const remoteExamples = {
  'json-editor': 'git@github.com:wibetter/json-editor.git',
  pigNews: 'git@github.com:wibetter/pigNews.git'
};
const types = [...Object.keys(templates), 'react&ts', ...Object.keys(remoteExamples)];

function packageName(target, name) {
  const validate = require('validate-npm-package-name');
  const inferred = path
    .basename(target)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const normalized = inferred.replace(/^-+|-+$/g, '');
  const result = name ?? (validate(normalized).validForNewPackages ? normalized : 'akfun-app');
  if (!validate(result).validForNewPackages) {
    throw new Error(`无效的 npm 包名 "${result}"，请使用 --name 指定有效的包名`);
  }
  return result;
}

function writeTemplate(type, target, name) {
  const template = templates[type];
  const app = type !== 'library';
  const manifest = {
    name,
    version: '0.1.0',
    private: true,
    ...require(path.join(root, app ? 'package.json' : 'library/package.json')),
    dependencies: template.dependencies,
    devDependencies: { akfun: `^${akfun.version}`, ...template.devDependencies },
    engines: akfun.engines
  };
  if (type === 'react-ts') {
    manifest.scripts = {
      ...manifest.scripts,
      typecheck: 'tsc --noEmit',
      build: 'npm run typecheck && akfun build'
    };
  }

  fs.mkdirSync(target, { recursive: true });
  const copy = (source, dest = source) =>
    fs.cpSync(path.join(root, source), path.join(target, dest), {
      recursive: true,
      force: false,
      errorOnExist: true
    });

  copy('gitignore', '.gitignore');
  copy(`${type}/src`, 'src');
  copy(`${type}/akfun.config.js`, 'akfun.config.js');
  if (app) {
    copy('index.html', 'src/index.html');
    copy('style.css', 'src/style.css');
    copy('README.md');
  } else {
    copy('library/README.md', 'README.md');
  }
  if (type === 'react-ts') copy('react-ts/tsconfig.json', 'tsconfig.json');
  fs.writeFileSync(path.join(target, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx'
  });
}

async function init(type = 'react', dir = 'akfunProject', name) {
  if (!types.includes(type)) throw new Error(`未知项目模板 ${type}`);
  if (!dir.trim()) throw new Error('请指定项目目录');
  const target = path.resolve(dir);
  const existing = fs.lstatSync(target, { throwIfNoEntry: false });
  if (existing && (!existing.isDirectory() || fs.readdirSync(target).length)) {
    throw new Error(`目标已存在且不是空目录，已停止创建 ${target}`);
  }

  if (Object.hasOwn(remoteExamples, type)) {
    await promisify(require('./gitClone'))(remoteExamples[type], target);
    return;
  }
  writeTemplate(type === 'react&ts' ? 'react-ts' : type, target, packageName(target, name));
  console.log(
    `已创建项目 ${target}\n进入项目目录，运行 npm install 和 npm run ${type === 'library' ? 'build' : 'dev'}`
  );
}

module.exports = init;
module.exports.templates = templates;
module.exports.types = types;
