const { createHash } = require('node:crypto');
const fs = require('node:fs');
const { currentContext, resolve } = require('../../core/context');
const { getOption } = require('../../core/context/environment');

function getParams(config, options) {
  const env = options.env ?? config.env ?? getOption('env');
  const values = {
    ...config.envParams.common,
    ...(env && Object.hasOwn(config.envParams, env) ? config.envParams[env] : {})
  };
  const rules = Object.entries(values).map(([pattern, value]) => {
    try {
      new RegExp(pattern, 'g');
    } catch (cause) {
      throw new TypeError(`无效的 envParams 正则 ${pattern}`, { cause });
    }
    return [pattern, typeof value === 'function' ? value : String(value)];
  });
  return { env, rules };
}

function cacheOptions(config, options, mode, babel, tsconfig) {
  const { env, rules } = getParams(config, options);
  const { webpack } = config;
  const seen = new WeakSet();
  let dynamic = false;
  const serialized = JSON.stringify(
    {
      akfun: require('../../../package.json').version,
      webpack: require('webpack/package.json').version,
      babelCore: require('@babel/core/package.json').version,
      babelLoader: require('babel-loader/package.json').version,
      node: process.versions.node,
      babelEnv: process.env.BABEL_ENV || process.env.NODE_ENV,
      mode,
      environment: options.NODE_ENV,
      env,
      rules,
      babel,
      tsconfig,
      resolve: webpack.resolve,
      target: webpack.target,
      projectDir: webpack.projectDir,
      moduleRules: webpack.moduleRules,
      sassResources: webpack.sassResources,
      publicPath: options.assetsPublicPath,
      assetsSubDirectory: options.assetsSubDirectory,
      cacheVersion: webpack.cacheVersion
    },
    (key, value) => {
      // 函数闭包的外部状态无法从源码推断。显式提供 cacheVersion 后由调用方负责版本更新。
      if (typeof value === 'function') {
        dynamic = true;
        return value.toString();
      }
      if (value instanceof RegExp || typeof value === 'bigint') return value.toString();
      if (value && typeof value === 'object') {
        if (seen.has(value)) return '[reference]';
        seen.add(value);
      }
      return value;
    }
  );
  const version = createHash('sha256').update(serialized).digest('hex');
  const dependencies = [
    require.resolve('./webpack.base.conf'),
    __filename,
    require.resolve('./loaders/replaceParams'),
    currentContext().manager?.configPath,
    tsconfig,
    ...[
      'package.json',
      'package-lock.json',
      'yarn.lock',
      'pnpm-lock.yaml',
      '.babelrc',
      '.babelrc.json',
      '.babelrc.js',
      'babel.config.js',
      'babel.config.cjs',
      'babel.config.json'
    ].map(resolve)
  ].filter((file) => file && fs.existsSync(file));
  const persistent = !dynamic || webpack.cacheVersion !== undefined;
  return {
    rules,
    cache: persistent
      ? {
          type: 'filesystem',
          name: `${options.NODE_ENV || 'development'}--${mode}-cache`,
          cacheDirectory: resolve('node_modules/.cache/webpack'),
          version,
          buildDependencies: { config: dependencies },
          compression: 'gzip'
        }
      : { type: 'memory' },
    babelCache: {
      cacheDirectory: persistent ? resolve('node_modules/.cache/babel-loader') : false,
      cacheCompression: false,
      cacheIdentifier: version
    }
  };
}

module.exports = { cacheOptions, getParams };
