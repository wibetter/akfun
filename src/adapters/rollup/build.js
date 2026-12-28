const path = require('node:path');
const { inputPath } = require('./paths');
const { resolve } = require('../../core/context');
const ora = require('ora');
const rollup = require('rollup');
const protectInputs = require('./protectInputs');
const terser = require('@rollup/plugin-terser'); // 压缩
const { isArray, isObject } = require('../../shared/typeof');

async function rollupBuildFunc(envConfig, warnings) {
  // create a bundle
  const bundle = await rollup.rollup({
    input: envConfig.input,
    external: envConfig.external || envConfig.externals, // 兼容新旧两种写法
    onwarn(warning, handle) {
      warnings.push(warning.message);
      handle(warning);
    },
    plugins: envConfig.plugins
  });

  try {
    const outputs = [].concat(envConfig.output);
    const results = await Promise.allSettled(outputs.map((output) => bundle.write(output)));
    const failure = results.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
    return results.flatMap(({ value }, i) => {
      const dir = outputs[i].dir || path.dirname(outputs[i].file);
      return value.output.map((file) => path.resolve(dir, file.fileName));
    });
  } finally {
    await bundle.close();
  }
}

/**
 * 构建 ESM 或 CommonJS 模块
 * @param {*} config: akfun 配置文件
 * @param {*} envConfig: 当前环境配置
 * @param {*} _rollupConfig: 自定义 rollup 配置
 * @param {*} consoleTag 控制台输出标签
 */
module.exports = async function (config, envConfig, _rollupConfig, consoleTag, warnings, outputs) {
  const curRollupConfig = _rollupConfig;
  const curWebpackConfig = config.webpack;
  const buildFormat = [
    ...new Set(
      []
        .concat(curRollupConfig.output)
        .map(({ format = 'es' }) =>
          ['es', 'module'].includes(format) ? 'esm' : format === 'commonjs' ? 'cjs' : format
        )
    )
  ].join('/');
  const compress = envConfig.compress ?? true; // 是否压缩代码
  if (envConfig && envConfig.input) {
    curRollupConfig.input = inputPath(envConfig.input);
  }

  // 处理 externals，用户手动添加要剔除的依赖
  let externals = []; // rollup 的 externals 是数组格式

  const webpackExternals = curWebpackConfig.externals || curWebpackConfig.external;
  if (webpackExternals && isArray(webpackExternals)) {
    externals = externals.concat(webpackExternals);
  } else if (webpackExternals && isObject(webpackExternals)) {
    externals = externals.concat(Object.keys(webpackExternals));
  }

  const curExternal = envConfig.external;
  if (curExternal && isArray(curExternal)) {
    externals = externals.concat(curExternal);
  } else if (curExternal && isObject(curExternal)) {
    externals = externals.concat(Object.keys(curExternal));
  }

  // 添加到 rollup 配置中（rollup 使用 external 而不是 externals）
  curRollupConfig.external = externals;

  const chunks = new Set();
  // 在输出阶段统一添加 terser，避免默认压缩产物重复压缩或把内部标记传给 Rollup。
  function configureOutput({ notCompressed, ...output }) {
    const plugins = [].concat(output.plugins || []);
    if (compress && !notCompressed) {
      if (!plugins.some((plugin) => plugin?.name === 'terser')) plugins.push(terser());
    }
    if (output.dir) output.dir = resolve(output.dir);
    if (output.file) output.file = resolve(output.file);
    const ownership = {
      name: 'akfun-output-ownership',
      generateBundle: {
        order: 'post',
        handler(options, bundle) {
          const dir = options.dir || path.dirname(options.file);
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== 'chunk') continue;
            const file = path.resolve(dir, chunk.fileName);
            if (chunks.has(file)) this.error(`多个 Rollup 输出会覆盖同一模块 ${file}`);
            chunks.add(file);
          }
          return outputs.prepare(dir, Object.keys(bundle));
        }
      }
    };
    return { ...output, plugins: [...plugins, protectInputs, ownership] };
  }
  curRollupConfig.output = isArray(curRollupConfig.output)
    ? curRollupConfig.output.map(configureOutput)
    : configureOutput(curRollupConfig.output);
  const spinner = ora(`${consoleTag}开启${buildFormat}模块构建模式...`).start();
  try {
    const files = await rollupBuildFunc(curRollupConfig, warnings);
    spinner.succeed(`${consoleTag}${buildFormat}模块构建完成。`);
    return files;
  } catch (error) {
    spinner.fail(`${consoleTag}${buildFormat}模块构建失败。`);
    throw error;
  }
};
