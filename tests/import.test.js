const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const project = require('./project');

test('CommonJS、ESM 与分入口不会提前执行配置、加载 CLI、构建器或云 SDK', (t) => {
  const p = project(t, {
    'akfun.config.js':
      "require('node:fs').appendFileSync(__dirname+'/read', 'x');module.exports={webpack:{entry:'./src/index.js'}};",
    'src/index.js': '',
    'probe.cjs': `
   const assert = require('node:assert/strict');
   const fs = require('node:fs');
   (async()=>{
     const root = require('akfun');
     const named = await import('akfun');
     const {resolve} = await import('akfun/utils.js');
     const {createWebpackBaseConfig,webpackBaseConfigPath} = await import('akfun/config.js');
     assert.equal(root.resolve,resolve);
     assert.equal(root.build,require('akfun/build').build);
     assert.equal(root.dev,require('akfun/dev').dev);
     assert.equal(root.build2node,(await import('akfun/build.js')).build2node);
     assert.equal(typeof root.aliBOS,'function');
     assert.equal(typeof root.baiduBOS,'function');
     assert.equal(named.build,root.build);
     assert.equal(webpackBaseConfigPath,require.resolve('akfun/src/adapters/webpack/webpack.base.conf.js'));
     assert.equal(fs.existsSync('read'),false);
     for (const dep of ['webpack','rollup','@baiducloud/sdk','ali-oss','ora','akfun/src/core/build','akfun/src/core/config','akfun/src/dev','akfun/src/cli',webpackBaseConfigPath]) {
       assert.equal(require.cache[require.resolve(dep,{paths:[__dirname,require.resolve('akfun')]})],undefined,dep);
     }
     const lazy = named.curWebpackBaseConfPath;
     assert.ok(Object.keys(lazy).includes('entry'));
     assert.deepEqual(lazy.entry,{index:'./src/index.js'});
     assert.equal(fs.readFileSync('read','utf8'),'x');
     lazy.entry={}; assert.deepEqual(lazy.entry,{});
     assert.deepEqual(createWebpackBaseConfig().entry,{index:'./src/index.js'});
     assert.equal(fs.readFileSync('read','utf8'),'xx');
     const inline=createWebpackBaseConfig({webpack:{entry:'./src/index.js',resolve:{alias:{demo:'/demo'}}}});
     assert.equal(inline.resolve.alias.demo,'/demo');
     assert.equal(fs.readFileSync('read','utf8'),'xx');
   })().catch(e=>{ console.error(e); process.exitCode=1; });
   `
  });
  fs.mkdirSync(p.resolve('node_modules'));
  fs.symlinkSync(path.resolve(__dirname, '..'), p.resolve('node_modules/akfun'), 'junction');
  const run = spawnSync(process.execPath, ['probe.cjs'], { cwd: p.root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr + run.stdout);
});
