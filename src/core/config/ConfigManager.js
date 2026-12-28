/**
 * 配置管理器
 * 负责加载、合并和验证配置
 */
const path = require('path');
const fs = require('fs');
const chalk = require('chalk');
const deepMergeConfig = require('../../shared/deepMergeConfig');

const { currentContext, currentRoot } = require('../context');
const { validateConfig, assertConfigObject, parsePort } = require('./configValidator');
const createDefaults = require('./default.config');
const { directory } = require('./assets');
const { writeSnapshot } = require('./snapshot');

class ConfigManager {
  constructor(root = currentRoot()) {
    this.root = fs.realpathSync(root);
    this.defaultConfig = createDefaults(this.root);
    this.reset();
  }

  loadUserConfig(configPath, { strict = false } = {}) {
    this.reset();
    this.configPath = path.resolve(this.root, configPath);
    try {
      if (!fs.statSync(this.configPath).isFile()) throw new Error('配置路径必须指向文件');
      const file = require.resolve(this.configPath);
      delete require.cache[file];
      const config = require(file);
      assertConfigObject(config);
      this.userConfig = config;
      console.log(chalk.green(`✓ 已加载配置文件: ${this.configPath}`));
      return config;
    } catch (cause) {
      const error = new Error(`加载配置文件失败 ${this.configPath}\n${cause.message}`, { cause });
      error.code = 'AKFUN_CONFIG_LOAD_FAILED';
      this.loadError = error;
      if (strict) throw error;
      // 保留手动加载的 null 返回约定，后续合并仍需显式处理失败。
      console.error(chalk.red(error.message));
      return null;
    }
  }

  autoLoadConfig(
    configFiles = ['akfun.config.js', 'akfun.config.json', '.akfunrc.js', '.akfunrc.json'],
    options
  ) {
    this.reset();
    for (const file of configFiles) {
      const configPath = path.resolve(this.root, file);
      if (fs.lstatSync(configPath, { throwIfNoEntry: false }))
        return this.loadUserConfig(configPath, options);
    }
    return null;
  }

  mergeConfig(userConfig) {
    if (this.loadError && userConfig === undefined) throw this.loadError;
    const source = userConfig === undefined ? (this.userConfig ?? {}) : userConfig;
    assertConfigObject(source);
    this.mergedConfig = deepMergeConfig(this.defaultConfig, source);
    return this.mergedConfig;
  }

  // 供 CLI、Node API 和 inspect 共用，只有自动查找未命中才使用默认值。
  resolveConfig(input) {
    this.reset();
    if (typeof input === 'string') this.loadUserConfig(input, { strict: true });
    else if (input == null) this.autoLoadConfig(undefined, { strict: true });
    else {
      assertConfigObject(input);
      this.userConfig = input;
    }
    this.mergeConfig();
    const config = this.validateConfig();
    config.dev.port =
      config.dev.https && this.userConfig?.dev?.port == null ? 443 : parsePort(config.dev.port);
    for (const options of [config.dev, config.build, config.build2lib]) {
      options.assetsSubDirectory = directory(options.assetsSubDirectory);
    }
    for (const options of [config.build, config.build2lib]) {
      options.assetsRoot = path.resolve(this.root, options.assetsRoot);
      if (options.output?.path) options.output.path = path.resolve(this.root, options.output.path);
    }
    const debug = process.env.AKFUN_DEBUG;
    if (debug && !/^(0|false|no|off)$/i.test(debug)) this.printConfigSummary();
    return config;
  }

  /**
   * 获取配置
   * @param {string} key - 配置键路径（支持点号分隔，如 'webpack.resolve.alias'）
   * @returns {any} 配置值
   */
  getConfig(key) {
    if (!this.mergedConfig) {
      this.mergeConfig();
    }

    if (!key) {
      return this.mergedConfig;
    }

    // 支持点号分隔的键路径
    const keys = key.split('.');
    let result = this.mergedConfig;

    for (const k of keys) {
      if (result && typeof result === 'object' && k in result) {
        result = result[k];
      } else {
        return undefined;
      }
    }

    return result;
  }

  /**
   * 设置配置值（仅在内存中）
   * @param {string} key - 配置键路径
   * @param {any} value - 配置值
   */
  setConfig(key, value) {
    if (!this.mergedConfig) {
      this.mergeConfig();
    }

    const keys = key.split('.');
    if (keys.some((part) => ['__proto__', 'prototype', 'constructor'].includes(part)))
      throw new Error('无效的配置路径');
    let target = this.mergedConfig;

    for (let i = 0; i < keys.length - 1; i++) {
      const k = keys[i];
      if (!(k in target) || typeof target[k] !== 'object') {
        target[k] = {};
      }
      target = target[k];
    }

    target[keys[keys.length - 1]] = value;
  }

  validateConfig() {
    return validateConfig(this.mergedConfig || this.mergeConfig());
  }

  /**
   * 打印配置摘要
   * @private
   */
  printConfigSummary() {
    console.log(chalk.cyan('\n📋 配置摘要:'));

    const config = this.mergedConfig;
    console.log(chalk.gray(`   项目目录 ${this.root}`));
    console.log(
      chalk.gray(`   配置来源 ${this.configPath || (this.userConfig ? '内联配置' : '默认值')}`)
    );

    if (config.dev) {
      console.log(chalk.gray('   开发环境:'));
      console.log(chalk.gray(`     - 端口: ${config.dev.port}`));
      console.log(chalk.gray(`     - 自动打开浏览器: ${config.dev.autoOpenBrowser}`));
      console.log(
        chalk.gray(`     - 代理配置: ${Object.keys(config.dev.proxyTable || {}).length} 个`)
      );
    }

    if (config.build) {
      console.log(chalk.gray('   生产构建:'));
      console.log(
        chalk.gray(`     - 输出目录: ${config.build.output?.path || config.build.assetsRoot}`)
      );
      console.log(chalk.gray(`     - SourceMap: ${config.build.productionSourceMap}`));
      console.log(chalk.gray(`     - Gzip 压缩: ${config.build.productionGzip}`));
    }

    if (config.webpack && config.webpack.resolve) {
      console.log(chalk.gray('   Webpack 配置:'));
      console.log(chalk.gray(`     - 解析扩展名: ${config.webpack.resolve.extensions.length} 个`));
      console.log(
        chalk.gray(`     - 别名配置: ${Object.keys(config.webpack.resolve.alias || {}).length} 个`)
      );
    }

    if (config.settings) {
      console.log(chalk.gray('   代码检查:'));
      console.log(chalk.gray(`     - ESLint: ${config.settings.enableESLint}`));
      console.log(chalk.gray(`     - StyleLint: ${config.settings.enableStyleLint}`));
    }

    console.log('');
  }

  /**
   * 重置配置管理器
   */
  reset() {
    this.loadError = null;
    this.userConfig = null;
    this.mergedConfig = null;
    this.configPath = null;
  }

  /**
   * 获取默认配置
   * @returns {Object}
   */
  getDefaultConfig() {
    return this.defaultConfig;
  }

  /**
   * 获取用户配置
   * @returns {Object|null}
   */
  getUserConfig() {
    return this.userConfig;
  }

  /**
   * 导出配置到文件（用于调试）
   * @param {string} outputPath - 输出路径
   */
  exportConfig(outputPath) {
    if (!this.mergedConfig) {
      this.mergeConfig();
    }

    try {
      const file = writeSnapshot(path.resolve(this.root, outputPath), this.mergedConfig);
      console.log(chalk.green(`✓ 配置已导出到: ${file}`));
      return file;
    } catch (error) {
      console.error(chalk.red(`❌ 配置导出失败: ${error.message}`));
      return false;
    }
  }
}

// 兼容解构保存的 configManager。方法调用时访问所属项目最近一次加载的状态。
function view(getContext) {
  const api = Object.create(ConfigManager.prototype);
  function instance() {
    const context = getContext();
    return (context.manager ??= new ConfigManager(context.root));
  }
  for (const key of [
    'root',
    'defaultConfig',
    'userConfig',
    'mergedConfig',
    'configPath',
    'loadError'
  ]) {
    Object.defineProperty(api, key, {
      enumerable: true,
      get: () => instance()[key],
      set: (value) => {
        instance()[key] = value;
      }
    });
  }
  api.ConfigManager = ConfigManager;
  return api;
}

module.exports = view(currentContext);
module.exports.forProject = (context) => view(() => context);
