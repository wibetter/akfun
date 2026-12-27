const { isIP } = require('node:net');
const chalk = require('chalk');

const record = (value) => Object.prototype.toString.call(value) === '[object Object]';
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const sections = [
  'settings',
  'webpack',
  'dev',
  'build',
  'build2lib',
  'build2esm',
  'build2node',
  'envParams'
];

function assertConfigObject(value) {
  if (!record(value)) throw new TypeError('AKFun 配置必须是一个对象');
}

function parsePort(port, name = 'dev.port') {
  if (typeof port === 'string' && /^\d+$/.test(port)) port = Number(port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new RangeError(`${name} 必须是 1-65535 之间的整数`);
  }
  return port;
}

class ConfigValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }

  validate(config) {
    this.errors = [];
    this.warnings = [];
    assertConfigObject(config);
    for (const key of sections) {
      if (config[key] !== undefined && !record(config[key])) this.errors.push(`${key} 必须是对象`);
    }
    for (const name of ['webpack', 'dev', 'build', 'build2lib', 'build2esm', 'build2node']) {
      this.fields(config[name], name, ['typeCheck', 'createDeclaration'], 'boolean');
      this.fields(config[name], name, ['declarationDir', 'tsconfig'], 'string');
    }
    for (const name of ['webpack', 'dev', 'build', 'build2lib'])
      this.fields(config[name], name, ['fallbackToPages'], 'boolean');
    if (config.env !== undefined && typeof config.env !== 'string')
      this.errors.push('env 必须是字符串');
    const { settings, webpack, dev } = config;
    this.fields(
      settings,
      'settings',
      ['enableESLint', 'enableESLintFix', 'enableStyleLint', 'enableStyleLintFix'],
      'boolean'
    );
    if (webpack) {
      this.fields(webpack, 'webpack', ['moduleRules', 'plugins', 'sassResources'], 'array');
      this.fields(webpack, 'webpack', ['resolve'], 'object');
      this.fields(webpack, 'webpack', ['ignoreNodeModules'], 'boolean');
      this.entry(webpack.entry, 'webpack.entry');
      this.fields(webpack, 'webpack', ['template'], 'string');
      const { resolve, externals, babelPlugins } = webpack;
      if (resolve) {
        if (resolve.alias !== undefined && !record(resolve.alias) && !Array.isArray(resolve.alias))
          this.errors.push('webpack.resolve.alias 必须是对象或数组');
        if (resolve.extensions !== undefined) {
          if (!Array.isArray(resolve.extensions) || !resolve.extensions.every(text))
            this.errors.push('webpack.resolve.extensions 必须是字符串数组');
          else if (resolve.extensions.some((ext) => !ext.startsWith('.')))
            this.warnings.push('webpack.resolve.extensions 建议以 "." 开头');
        }
      }
      if (externals !== undefined && !['object', 'string', 'function'].includes(typeof externals))
        this.errors.push('webpack.externals 类型不正确');
      if (
        babelPlugins !== undefined &&
        !Array.isArray(babelPlugins) &&
        typeof babelPlugins !== 'function'
      )
        this.errors.push('webpack.babelPlugins 必须是数组或函数');
    }

    if (dev) {
      if (dev.port !== undefined) {
        try {
          parsePort(dev.port);
        } catch (e) {
          this.errors.push(e.message);
        }
      }
      this.fields(
        dev,
        'dev',
        [
          'autoOpenBrowser',
          'cssSourceMap',
          'closeHotReload',
          'watch',
          'hot',
          'liveReload',
          'strictPort'
        ],
        'boolean'
      );
      for (const key of ['hostname', 'publicHost']) {
        const host = dev[key];
        if (host !== undefined && (!text(host) || (!isIP(host) && !/^[a-zA-Z0-9._-]+$/.test(host))))
          this.errors.push(`dev.${key} 必须是主机名或 IP 地址`);
      }
      if (dev.https !== undefined && typeof dev.https !== 'boolean') {
        const pem = (value) => text(value) || (Buffer.isBuffer(value) && value.length);
        if (!record(dev.https) || !pem(dev.https.key) || !pem(dev.https.cert))
          this.errors.push('dev.https 必须是布尔值或包含 key 和 cert 的对象');
        if (dev.https?.ca !== undefined && !pem(dev.https.ca))
          this.errors.push('dev.https.ca 必须是证书或路径');
      }
      this.fields(dev, 'dev', ['proxyTable'], 'object');
    }
    for (const name of ['dev', 'build', 'build2lib']) {
      const section = config[name];
      if (!section) continue;
      this.entry(section.entry, name + '.entry');
      this.fields(
        section,
        name,
        ['env', 'NODE_ENV', 'assetsRoot', 'assetsPublicPath', 'assetsSubDirectory'],
        'string'
      );
      this.fields(
        section,
        name,
        [
          'cssExtract',
          'ignoreNodeModules',
          'productionSourceMap',
          'productionGzip',
          'bundleAnalyzerReport',
          'closeHtmlWebpackPlugin'
        ],
        'boolean'
      );
      this.fields(section, name, ['productionGzipExtensions', 'plugins'], 'array');
      this.fields(section, name, ['output'], 'object');
      if (section.assetsRoot !== undefined && !text(section.assetsRoot))
        this.errors.push(name + '.assetsRoot 不能为空');
      if (section.output?.path !== undefined && !text(section.output.path))
        this.errors.push(name + '.output.path 必须是有效路径');
    }
    for (const name of ['build2esm', 'build2node']) {
      const section = config[name];
      if (!section) continue;
      this.fields(section, name, ['fileName', 'format', 'outDir', 'declarationDir'], 'string');
      if (name === 'build2esm')
        this.fields(section, name, ['assetsPublicPath', 'assetsSubDirectory'], 'string');
      this.fields(section, name, ['compress', 'declaration', 'preserveModules'], 'boolean');
      this.fields(section, name, ['excludeList'], 'array');
      if (section.type !== undefined && !['ts', 'js'].includes(section.type))
        this.errors.push(name + '.type 必须是 ts 或 js');
      const input = section.input;
      if (
        input !== undefined &&
        !text(input) &&
        !(Array.isArray(input) && input.length && input.every(text)) &&
        !(record(input) && Object.keys(input).length && Object.values(input).every(text))
      )
        this.errors.push(name + '.input 必须是文件名、数组或具名入口');
      if (section.output !== undefined) {
        const outputs = [].concat(section.output);
        if (!outputs.length || !outputs.every(record))
          this.errors.push(name + '.output 必须是对象或非空对象数组');
        else
          for (const output of outputs) {
            for (const key of ['file', 'dir', 'format'])
              if (output[key] !== undefined && !text(output[key]))
                this.errors.push(name + '.output.' + key + ' 必须是非空字符串');
            if (output.file && output.dir)
              this.errors.push(name + '.output.file 和 dir 不能同时设置');
          }
      }
    }
    for (const [name, params] of Object.entries(config.envParams || {})) {
      if (!record(params)) this.errors.push(`envParams.${name} 必须是对象`);
    }
    for (const warning of this.warnings) console.warn(chalk.yellow(warning));
    if (this.errors.length) {
      const error = new TypeError('配置验证失败\n' + this.errors.join('\n'));
      error.code = 'AKFUN_INVALID_CONFIG';
      error.errors = [...this.errors];
      throw error;
    }
    return config;
  }

  fields(object, prefix, fields, kind) {
    if (!object) return;
    for (const key of fields) {
      const value = object[key];
      if (value === undefined) continue;
      const valid =
        kind === 'array'
          ? Array.isArray(value)
          : kind === 'object'
            ? record(value)
            : typeof value === kind;
      if (!valid) this.errors.push(`${prefix}.${key} 必须是 ${kind} 类型`);
    }
  }

  entry(value, name) {
    if (value === undefined) return;
    const files = (v) => text(v) || (Array.isArray(v) && v.length && v.every(text));
    if (
      !files(value) &&
      !(
        record(value) &&
        Object.values(value).every((v) => files(v) || (record(v) && files(v.import)))
      )
    )
      this.errors.push(`${name} 必须是文件名、非空数组或具名入口`);
  }

  getErrors() {
    return this.errors;
  }
  getWarnings() {
    return this.warnings;
  }
  hasErrors() {
    return this.errors.length > 0;
  }
  hasWarnings() {
    return this.warnings.length > 0;
  }
}

const validateConfig = (config) => new ConfigValidator().validate(config);
module.exports = { ConfigValidator, validateConfig, assertConfigObject, parsePort };
