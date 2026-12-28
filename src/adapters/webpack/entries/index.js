const path = require('node:path');
const fs = require('node:fs');
const { resolve, currentRoot } = require('../../../core/context');

const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile();
const extensions = /\.[tj]sx?$/;
function entryName(name) {
  if (
    !name ||
    path.isAbsolute(name) ||
    name.includes('\\') ||
    name.split('/').some((segment) => !segment || ['.', '..', '__proto__'].includes(segment))
  )
    throw new Error(`无效的入口名 ${name}`);
  return name;
}

// 保留 pages 顶层入口。目录式页面只识别 main 和 index，以免把页面组件当成入口。
function scanPages(root = currentRoot()) {
  const start = path.resolve(root, 'src/pages');
  const entries = new Map();
  function visit(dir) {
    const list = fs
      .readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
    for (const item of list) {
      if (item.name.startsWith('.') || item.name === 'node_modules') continue;
      const file = path.join(dir, item.name);
      if (item.isDirectory()) {
        visit(file);
        continue;
      }
      if (!item.isFile() || !extensions.test(item.name) || /\.d\.ts$/.test(item.name)) continue;
      const stem = item.name.replace(extensions, '');
      if (dir !== start && !['index', 'main'].includes(stem)) continue;
      const key = entryName(
        dir === start ? stem : path.relative(start, dir).split(path.sep).join('/')
      );
      if (entries.has(key))
        throw new Error(`页面入口重名 ${key}，请明确配置 entry\n${entries.get(key)}\n${file}`);
      entries.set(key, file);
    }
  }
  if (fs.existsSync(start)) visit(start);
  return Object.fromEntries(entries);
}

function imports(entry) {
  return [].concat(entry.import ?? entry);
}

function filePath(request) {
  return request.split('!').at(-1).split(/[?#]/, 1)[0];
}

function resolveEntry(request, webpack) {
  const raw = filePath(request);
  if (!raw || request.includes('!')) return request;
  const local = raw.startsWith('.') || path.isAbsolute(raw) || raw.startsWith('src/');
  if (!local) return request; // 保留 npm 包名、别名等可由 Webpack 解析的请求
  const file = resolve(raw);
  const exists =
    fs.existsSync(file) || webpack.resolve.extensions.some((ext) => isFile(file + ext));
  if (!exists) return null;
  return raw.startsWith('src/') ? './' + request : request;
}

function normalize(webpack, environment, trace) {
  const entry = environment.entry ?? webpack.entry;
  if (!entry || !Object.keys(entry).length) {
    if (trace) trace.entrySource = 'src/pages';
    return scanPages();
  }
  if (trace) trace.entrySource = (environment.entry != null ? trace.target : 'webpack') + '.entry';
  const shorthand = typeof entry === 'string' || Array.isArray(entry);
  const pairs = Object.entries(shorthand ? { index: entry } : entry);
  const result = [];
  for (const [name, value] of pairs) {
    entryName(name);
    const requests = imports(value);
    const files = requests.map((file) => resolveEntry(file, webpack));
    const missing = files.indexOf(null);
    if (missing !== -1) {
      const request = requests[missing];
      const legacy = !shorthand && name === 'index' && request === './src/index.js';
      const fallback = environment.fallbackToPages ?? webpack.fallbackToPages ?? legacy;
      if (fallback && pairs.length === 1 && requests.length === 1) {
        const pages = scanPages();
        if (Object.keys(pages).length) {
          console.warn(
            `找不到入口 ${request}，按兼容配置扫描 src/pages。建议省略 entry 以启用自动扫描。`
          );
          if (trace) {
            trace.fallbackFrom = trace.entrySource;
            trace.entrySource = 'src/pages';
          }
          return pages;
        }
      }
      throw new Error(`找不到构建入口 ${name}: ${request}`);
    }
    const normalized = Array.isArray(value.import ?? value) ? files : files[0];
    result.push([name, value.import ? { ...value, import: normalized } : normalized]);
  }
  return Object.fromEntries(result);
}

function withClient(entry, client) {
  const files = [client, ...imports(entry)];
  return entry.import ? { ...entry, import: files } : files;
}

function adjacentTemplate(entry) {
  const name = filePath(imports(entry).at(-1));
  if (!name) return;
  const file = resolve(name);
  const suffix = path.extname(file);
  const html = suffix ? file.slice(0, -suffix.length) + '.html' : file + '.html';
  if (isFile(html)) return html;
  if (path.basename(file, suffix) === 'main') {
    const index = path.join(path.dirname(file), 'index.html');
    if (isFile(index)) return index;
  }
}

function template(entry, custom) {
  const local = adjacentTemplate(entry);
  if (local) return local;
  if (custom) return custom.includes('!') ? custom : resolve(custom);
  const index = resolve('src/index.html');
  return isFile(index) ? index : require.resolve('../../../scaffold/templates/index.html');
}

// 旧的 HTML/Vue 工具允许独立文件。它们只负责兼容性查询，不参与构建入口推断。
function legacyFiles(ext, ...dirs) {
  const files = new Map();
  for (const dir of dirs.map(resolve)) {
    if (!fs.existsSync(dir)) continue;
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (item.isFile() && path.extname(item.name) === ext)
        files.set(path.basename(item.name, ext), path.join(dir, item.name));
    }
  }
  return Object.fromEntries(files);
}
module.exports = { scanPages, normalize, withClient, adjacentTemplate, template, legacyFiles };
