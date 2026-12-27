const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const project = require('./project');

function fixture(t) {
  const p = project(t, {
    'tsconfig.json': {
      compilerOptions: {
        noEmit: true,
        target: 'ES2020',
        module: 'ESNext',
        strict: true,
        moduleResolution: 'Bundler',
        types: [],
        skipLibCheck: true
      },
      include: ['src']
    },
    'src/index.ts': "export const answer: number = 'wrong';",
    'dist/previous.txt': 'unchanged'
  });
  const options = { type: 'ts', input: './src/index.ts', declaration: true, compress: false };
  return {
    p,
    api: p.api,
    config: {
      webpack: {
        entry: { index: './src/index.ts' },
        createDeclaration: true,
        declarationDir: 'dist/web-types'
      },
      build2esm: { ...options, declarationDir: 'esm-types', outDir: 'dist/m' },
      build2node: { ...options, declarationDir: 'node-types', outDir: 'dist/n' }
    }
  };
}

test('声明生成或 typeCheck 会阻止错误输出，关闭检查仍能单独转译', async (t) => {
  const { p, api, config } = fixture(t);
  await assert.rejects(api.build('prod', config), /TS2322/);
  await assert.rejects(api.build2node(config), /TS2322/);
  await assert.rejects(api.build2esm(config), /TS2322/);
  assert.equal(p.read('dist/previous.txt'), 'unchanged');
  assert.equal(p.exists('dist/web-types/index.d.ts'), false);
  config.webpack.createDeclaration = false;
  config.webpack.typeCheck = true;
  await assert.rejects(api.build('prod', config), /TS2322/);
  config.webpack.typeCheck = false;
  const result = await api.build('prod', config);
  assert.ok(result.files.some((file) => file.endsWith('.js')));
  assert.equal(
    result.files.some((file) => file.endsWith('.d.ts')),
    false
  );
});

test('应用、UMD、ESM、Node 声明可供独立 TypeScript 项目消费，支持 noEmit 工程', async (t) => {
  const { p, api, config } = fixture(t);
  p.write('src/index.ts', 'export const answer:number=42;');
  config.build2lib = { declarationDir: 'dist/umd-types' };
  for (const [target, dir] of [
    ['prod', 'dist/web-types'],
    ['lib', 'dist/umd-types'],
    ['build2esm', 'esm-types'],
    ['build2node', 'node-types']
  ]) {
    const result = await (target.startsWith('build')
      ? api[target](config)
      : api.build(target, config));
    assert.ok(result.files.includes(p.resolve(dir, 'index.d.ts')), target);
    assert.match(p.read(dir + '/index.d.ts'), /answer: number/);
  }
  p.write(
    'consumer.ts',
    [
      "import {answer as a} from './dist/web-types';",
      "import {answer as b} from './esm-types';",
      "import {answer as c} from './node-types';",
      "import {answer as d} from './dist/umd-types';",
      'const value: number = a+b+c+d;'
    ].join('\n')
  );
  const program = ts.createProgram([p.resolve('consumer.ts')], {
    noEmit: true,
    strict: true,
    types: [],
    skipLibCheck: true,
    moduleResolution: ts.ModuleResolutionKind.Node10
  });
  assert.deepEqual(
    ts.getPreEmitDiagnostics(program).map((d) => d.messageText),
    []
  );
});

test('多个目标可复用默认声明目录，更新后同一配置继续生成', async (t) => {
  const { p, config, api } = fixture(t);
  delete config.build2esm.declarationDir;
  delete config.build2node.declarationDir;
  p.write('src/index.ts', 'export const answer = 42;');
  await api.build2node(config);
  await api.build2esm(config);
  assert.match(p.read('dist/types/index.d.ts'), /42/);
  p.write('src/index.ts', 'export const answer = 73;');
  await api.build2node(config);
  assert.match(p.read('dist/types/index.d.ts'), /73/);
});

test('不依赖宿主的 tsconfig，声明写入失败时脚本不发布', async (t) => {
  const p = project(t, {
    'src/index.ts': 'export const n:string="yes";',
    'dist/previous.txt': 'keep'
  });
  const config = {
    build2node: {
      type: 'ts',
      input: 'src/index.ts',
      outDir: 'dist/cjs',
      declaration: true,
      compress: false
    }
  };
  const result = await p.api.build2node(config);
  assert.ok(result.files.includes(p.resolve('dist/types/index.d.ts')));
  p.write('src/index.ts', 'export const n:string="new";');
  p.write('blocked', 'not a directory');
  config.build2node.declarationDir = 'blocked/types';
  await assert.rejects(p.api.build2node(config));
  assert.match(p.read('dist/cjs/index.js'), /yes/);
  assert.equal(p.read('dist/previous.txt'), 'keep');
});
