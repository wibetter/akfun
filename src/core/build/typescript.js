const fs = require('node:fs');
const path = require('node:path');
const { currentRoot, resolve } = require('../context');

function configFile(config, target) {
  const requested = config[target]?.tsconfig || config.webpack.tsconfig;
  const file = resolve(requested || 'tsconfig.json');
  if (requested && !fs.existsSync(file)) throw new Error(`找不到 TypeScript 配置文件 ${file}`);
  return fs.existsSync(file) ? file : undefined;
}

function check(config, target, dependencies) {
  const options = config[target];
  const web = ['dev', 'build', 'build2lib'].includes(target);
  const declarations =
    target !== 'dev' &&
    (web ? (options.createDeclaration ?? config.webpack.createDeclaration) : options.declaration);
  if (!declarations && !(options.typeCheck ?? (web && config.webpack.typeCheck))) return;
  const ts = require('typescript');
  const root = currentRoot();
  const file = configFile(config, target);
  const sys = { ...ts.sys, getCurrentDirectory: () => root };
  function verify(diagnostics) {
    const errors = diagnostics.filter((d) => d.category === ts.DiagnosticCategory.Error);
    if (!errors.length) return;
    const messages = errors.map((d) =>
      ts.formatDiagnostic(d, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => root,
        getNewLine: () => '\n'
      })
    );
    const error = new Error(messages.join('\n'));
    error.errors = messages;
    throw error;
  }
  const source = file
    ? ts.readConfigFile(file, ts.sys.readFile)
    : {
        config: {
          include: ['src/**/*'],
          compilerOptions: {
            target: 'ES2020',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            jsx: 'react-jsx',
            skipLibCheck: true
          }
        }
      };
  if (source.error) verify([source.error]);
  const parsed = ts.parseJsonConfigFileContent(
    source.config,
    sys,
    file ? path.dirname(file) : root,
    undefined,
    file
  );
  verify(parsed.errors);
  const dir = resolve(
    options.declarationDir ||
      (web && config.webpack.declarationDir) ||
      parsed.options.declarationDir ||
      (web ? options.output?.path || options.assetsRoot : 'dist/types')
  );
  const compilerOptions = {
    ...parsed.options,
    noCheck: false,
    noEmit: !declarations,
    emitDeclarationOnly: !!declarations,
    declaration: !!declarations,
    declarationMap: !!(declarations && parsed.options.declarationMap),
    declarationDir: declarations ? dir : undefined,
    outFile: undefined
  };
  const host = ts.createCompilerHost(compilerOptions);
  host.getCurrentDirectory = () => root;
  const program = ts.createProgram({
    rootNames: parsed.fileNames,
    options: compilerOptions,
    host,
    projectReferences: parsed.projectReferences
  });
  if (dependencies) {
    if (file) dependencies.add(file);
    for (const name of parsed.fileNames) dependencies.add(name);
  }
  verify(ts.getPreEmitDiagnostics(program));
  if (!declarations) return;
  const files = new Map();
  const emitted = program.emit(
    undefined,
    (name, content) => {
      if (/\.d\.[cm]?ts(?:\.map)?$/.test(name)) files.set(path.resolve(root, name), content);
    },
    undefined,
    true
  );
  verify(emitted.diagnostics);
  if (!files.size || emitted.emitSkipped)
    throw new Error('未生成 TypeScript 声明文件，请检查 tsconfig 输入');
  // 同一项目使用同一个 tsconfig 的多个构建目标可以复用声明。
  return { dir, files, owner: 'types:' + (file || root) };
}

// 先在内存中校验和生成，编译成功后与脚本共用产物清单和回滚。
async function writeDeclarations(declarations, outputs) {
  if (!declarations) return [];
  const { dir, files } = declarations;
  const names = [...files.keys()];
  await outputs.prepare(dir, names, true, declarations.owner);
  for (const [name, content] of files) {
    fs.mkdirSync(path.dirname(name), { recursive: true });
    fs.writeFileSync(name, content);
  }
  return names;
}

module.exports = { check, writeDeclarations, configFile };
