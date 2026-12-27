# 实践示例

本节提供 ConfigManager 在实际项目中的使用示例，帮助你快速上手。

## 验证与导出

```javascript
const { configManager } = require('akfun')
process.env.AKFUN_DEBUG = 'true'
try {
  configManager.resolveConfig()
  if (!configManager.exportConfig('./debug/config.json')) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
```

## 编程式构建

```javascript
const { build } = require('akfun')
const config = {
  webpack: { entry: './src/index.js' },
  build: { assetsRoot: './custom-dist' }
}
build('prod', config).then(({ files }) => console.log(files)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
```

## 多项目批量构建

下面的脚本按顺序构建三个独立项目，每个项目从自己的根目录加载配置。

```javascript
const { createProject } = require('akfun')

async function buildAll() {
  for (const root of ['./admin', './mobile', './desktop']) {
    const project = createProject(root)
    const result = await project.build('prod')
    console.log(project.root, result.files)
  }
}

buildAll().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
```

## 动态修改配置

根据运行时条件动态调整配置：

```javascript
const { configManager } = require('akfun')

configManager.autoLoadConfig()
configManager.mergeConfig()

// 根据环境变量调整端口
if (process.env.PORT) {
  configManager.setConfig('dev.port', parseInt(process.env.PORT))
}

// 根据命令行参数开启打包分析
if (process.argv.includes('--analyze')) {
  configManager.setConfig('build.bundleAnalyzerReport', true)
}

// 根据分支名设置不同的输出路径
const branch = process.env.GIT_BRANCH || 'main'
if (branch !== 'main') {
  configManager.setConfig('build.assetsRoot', `./dist-${branch}`)
}

const finalConfig = configManager.getConfig()
console.log('最终配置:', JSON.stringify(finalConfig, null, 2))
```

## 配置对比

对比默认配置和用户配置的差异，帮助理解配置的实际效果：

```javascript
const { configManager } = require('akfun')

configManager.autoLoadConfig()

const defaultConfig = configManager.getDefaultConfig()
const userConfig = configManager.getUserConfig()
const mergedConfig = configManager.mergeConfig()

console.log('默认端口:', defaultConfig.dev.port)
console.log('用户配置端口:', userConfig?.dev?.port || '未配置')
console.log('最终端口:', mergedConfig.dev.port)
```
