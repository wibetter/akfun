const nodeOutputs = require('./nodeOutput');
const { externalOptions } = require('./paths');
const { nodeResolve } = require('@rollup/plugin-node-resolve'); // 支持node中的文件导入
const transpile = require('./typescript');
const commonjs = require('@rollup/plugin-commonjs'); // 识别cmd模块
const json = require('@rollup/plugin-json'); // 识别json类型文件
const alias = require('@rollup/plugin-alias'); // 简写配置
const { nodeExternals } = require('rollup-plugin-node-externals');
const { resolveToCurrentRoot } = require('../../core/context');
const { getBuildBanner } = require('../../core/context/akfunParams');

/**
 * 用于生成构建 node 模块的 rollup 配置
 * 备注：node 模块构建不需要使用 babel，也不需要处理css、图片、svg 等文件。
 * @param {*} curConfig 当前项目配置
 * @param {*} curEnvConfig 当前环境配置
 *
 * 支持的配置项目（curEnvConfig）
 * - type: 项目构建类型（ts、js）
 * - format: 构建格式（esm、cjs）
 * - input: 构建入口文件
 * - fileName: 构建输出文件名
 * - outDir: 构建输出目录
 * - excludeList: 构建排除列表
 * - declaration: 是否生成声明文件
 * - declarationDir: 声明文件输出目录
 */
module.exports = function (curConfig, curEnvConfig) {
  const output = nodeOutputs(curEnvConfig);
  const buildType = curEnvConfig.type || 'ts';
  const curWebpackConfig = curConfig.webpack || {};

  let rollupInput = resolveToCurrentRoot('src/main.js'); // 默认入口文件为 src/main.js
  if (curEnvConfig.input) {
    rollupInput = curEnvConfig.input;
  }

  return {
    banner: getBuildBanner(),
    input: rollupInput,
    plugins: [
      alias({
        entries: Object.entries(curWebpackConfig.resolve.alias || {}).map(
          ([find, replacement]) => ({
            find,
            replacement
          })
        )
      }),
      nodeExternals({
        ...externalOptions(),
        include: curEnvConfig.excludeList || []
      }),
      nodeResolve({
        rootDir: resolveToCurrentRoot('.'),
        extensions: curWebpackConfig.resolve.extensions
      }),
      buildType === 'ts' ? transpile(curConfig, 'build2node') : undefined,
      commonjs({
        transformMixedEsModules: true, // 转换混合的 ES 模块和 CommonJS 模块
        strictRequires: true, // 严格模式处理 require，确保所有 require 都被正确处理
        ignoreDynamicRequires: true // 忽略动态 require
      }),
      json()
    ],
    output
  };
};
