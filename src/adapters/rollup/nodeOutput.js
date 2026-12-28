const fs = require('node:fs');
const path = require('node:path');
const { resolve } = require('../../core/context');

const formats = new Map([
  ['es', 'es'],
  ['esm', 'es'],
  ['module', 'es'],
  ['cjs', 'cjs'],
  ['commonjs', 'cjs'],
  ...['amd', 'iife', 'system', 'systemjs', 'umd'].map((name) => [name, name])
]);

// Node 根据离文件最近的 package.json 解释 .js，输出目录也可以是一个独立的包。
function packageType(dir) {
  for (;;) {
    const file = path.join(dir, 'package.json');
    if (fs.existsSync(file))
      return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')).type;
    const parent = path.dirname(dir);
    if (parent === dir || path.basename(dir) === 'node_modules') return;
    dir = parent;
  }
}

function validateFormat(file, format, type) {
  const ext = path.extname(file);
  const esm = ext === '.mjs' || (ext === '.js' && type === 'module');
  const cjs = ext === '.cjs' || (ext === '.js' && type === 'commonjs');
  if ((format === 'es' && cjs) || (format === 'cjs' && esm))
    throw new Error(`build2node 输出文件 ${file} 与模块格式 ${format} 冲突，请使用 .mjs 或 .cjs`);
}

function nodeOutput(options, output) {
  const { file, entryFileNames } = output;
  const dir = output.dir || options.outDir || 'dist';
  const type = packageType(resolve(file ? path.dirname(file) : dir));
  const name = file || entryFileNames || options.fileName;
  const requested =
    output.format ??
    options.format ??
    (typeof name === 'string' && name.endsWith('.mjs') ? 'es' : 'cjs');
  const format = formats.get(requested);
  if (!format) throw new Error(`build2node.format 不支持 ${requested}`);
  const defaults = { exports: 'auto', generatedCode: 'es2015' };
  if (file) {
    validateFormat(file, format, type);
    return { ...defaults, ...output, format };
  }
  const preserveModules = output.preserveModules ?? options.preserveModules ?? !options.output;
  const result = {
    ...defaults,
    dir,
    ...output,
    format,
    preserveModules
  };
  if (preserveModules) result.preserveModulesRoot = resolve(output.preserveModulesRoot || 'src');
  // 保留未指定文件名的历史 .js 路径，在包明确要求相反格式时使用无歧义的扩展名。
  let suffix = '.js';
  if (format === 'es' && (type === 'commonjs' || (name && type !== 'module'))) suffix = '.mjs';
  if (format === 'cjs' && type === 'module') suffix = '.cjs';
  if (suffix !== '.js' && !result.chunkFileNames) result.chunkFileNames = '[name]-[hash]' + suffix;
  if (entryFileNames) {
    if (typeof entryFileNames === 'string') validateFormat(entryFileNames, format, type);
    return result;
  }
  const standard = '[name]' + suffix;
  if (name === undefined) return { ...result, entryFileNames: standard };
  if (
    !name.trim() ||
    path.win32.isAbsolute(name) ||
    name.includes('\\') ||
    name.split('/').some((part) => ['', '.', '..'].includes(part))
  )
    throw new Error(`build2node.fileName 必须是输出目录内的相对文件名 ${name}`);
  const multiple =
    options.input && typeof options.input === 'object' && Object.keys(options.input).length > 1;
  if (multiple && !name.includes('[name]'))
    throw new Error('build2node 多入口的 fileName 应包含 [name]');
  const filename = /\.(?:c|m)?js$/.test(name) ? name : name + suffix;
  validateFormat(filename, format, type);
  // preserveModules 也会为依赖调用 entryFileNames，不能把所有模块重命名为同一个文件。
  result.entryFileNames = (chunk) => (chunk.isEntry ? filename : standard);
  return result;
}

module.exports = function nodeOutputs(options) {
  return Array.isArray(options.output)
    ? options.output.map((output) => nodeOutput(options, output))
    : nodeOutput(options, options.output || {});
};
