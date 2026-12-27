# 构建配置

本节介绍 AKFun 的各种构建模式配置，包括生产构建、UMD 库构建、ESM 库构建和 Node 模块构建。

## 生产构建（build）

`akfun build` 用于构建生产环境的静态资源，输出经过压缩优化的文件。

### 完整配置

```javascript
const path = require('path')
const resolve = (dir) => path.resolve(__dirname, dir)

module.exports = {
  build: {
    NODE_ENV: 'production',
    assetsRoot: resolve('./dist'),
    assetsPublicPath: '/',
    assetsSubDirectory: '',
    productionSourceMap: false,
    productionGzip: false,
    productionGzipExtensions: ['js', 'css', 'json'],
    bundleAnalyzerReport: false
  }
}
```

### 配置项详解

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `NODE_ENV` | `string` | `'production'` | 环境模式。`production` 模式会启用代码压缩、Tree Shaking、作用域提升等优化，产物体积更小、运行更快 |
| `assetsRoot` | `string` | `resolve('dist')` | 构建产物的输出目录，必须是绝对路径。构建完成后所有文件都会输出到此目录 |
| `assetsPublicPath` | `string` | `'/'` | 静态资源的引用根路径，所有资源 URL 都会以此值为前缀。部署到子路径时需要修改（如 `'/my-app/'`），使用 CDN 时设为 CDN 地址（如 `'https://cdn.example.com/assets/'`） |
| `assetsSubDirectory` | `string` | `''` | 静态资源的二级路径，会拼接在 `assetsPublicPath` 之后 |
| `productionSourceMap` | `boolean` | `false` | 是否生成 Source Map 文件。Source Map 用于将压缩后的代码映射回原始源代码，方便在浏览器中调试线上问题 |
| `productionGzip` | `boolean` | `false` | 是否开启 Gzip 压缩，构建时为每个资源额外生成 `.gz` 文件，需要服务器端配合开启 Gzip 静态文件服务 |
| `productionGzipExtensions` | `string[]` | `['js', 'css', 'json']` | Gzip 压缩的文件类型，指定哪些扩展名的文件需要生成 `.gz` 版本 |
| `bundleAnalyzerReport` | `boolean` | `false` | 是否生成打包分析报告，构建完成后会打开一个可视化页面，展示各模块的体积占比，帮助找出优化空间 |

### Source Map

Source Map 用于在浏览器中调试压缩后的代码。生产环境默认关闭，如需开启：

```javascript
module.exports = {
  build: {
    productionSourceMap: true
  }
}
```

::: warning 注意
开启 Source Map 会增加构建时间和产物体积，且可能暴露源代码。建议仅在需要线上调试时临时开启，排查完问题后关闭。
:::

### Gzip 压缩

开启 Gzip 压缩可以显著减小传输体积（通常可压缩 60%~80%），但需要服务器端配合支持：

```javascript
module.exports = {
  build: {
    productionGzip: true,
    productionGzipExtensions: ['js', 'css', 'json']
  }
}
```

::: tip
许多托管平台（如 Netlify、Vercel）和 Web 服务器（如 Nginx）已支持自动 Gzip 压缩，此时无需在构建时开启。构建时生成 `.gz` 文件主要适用于服务器不支持动态压缩的场景。
:::

### 打包分析

开启打包分析报告，帮助你了解产物的体积分布，找出优化空间：

```javascript
module.exports = {
  build: {
    bundleAnalyzerReport: true
  }
}
```

构建完成后会自动打开一个可视化的分析页面，展示各模块的体积占比。你可以据此判断是否需要拆分代码、按需引入或使用 CDN 加载某些大型依赖。


## UMD 库构建（build2lib）

`akfun build2lib` 将项目构建为 UMD 格式的库文件，适用于通过 `<script>` 标签、CommonJS 或 AMD 方式引入。

UMD（Universal Module Definition）是一种兼容多种模块系统的格式，生成的代码会自动检测当前环境并选择合适的模块加载方式，可以在浏览器全局变量、CommonJS 和 AMD 环境下使用。

### 完整配置

```javascript
module.exports = {
  build2lib: {
    NODE_ENV: 'production',
    libraryName: 'MyLibrary',
    assetsRoot: resolve('dist'),
    assetsPublicPath: '/',
    assetsSubDirectory: '',
    productionSourceMap: false,
    productionGzip: false,
    productionGzipExtensions: ['js', 'css', 'json'],
    bundleAnalyzerReport: false
  }
}
```

### 配置项详解

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `libraryName` | `string` | `''` | 库的全局变量名。通过 `<script>` 标签引入后，可以通过 `window.MyLibrary` 访问库的导出内容 |

其余配置项与 [生产构建](#生产构建-build) 相同。

### 使用示例

配置 `libraryName` 为 `'MyUtils'` 后，构建产物可以这样使用：

```html
<!-- 通过 script 标签引入（全局变量） -->
<script src="dist/index.js"></script>
<script>
  // 通过全局变量访问
  MyUtils.doSomething()
</script>
```

```javascript
// CommonJS
const MyUtils = require('my-utils')

// ES Module
import MyUtils from 'my-utils'
```

::: tip
`libraryName` 应使用合法的 JavaScript 标识符（如 `MyUtils`、`MyLib`），避免使用连字符等特殊字符。
:::

## ESM 库构建（build2esm）

`akfun build2esm` 基于 **Rollup** 将项目构建为 ESM 格式的库文件，支持 Tree Shaking，适用于现代模块系统。

### 完整配置

```javascript
module.exports = {
  build2esm: {
    input: resolve('src/main.js'),
    fileName: 'index',
    svgDir: 'src/icons/**'
  }
}
```

### 配置项详解

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `input` | `string` | — | 入口文件路径，构建的起点。通常指向库的主入口文件 |
| `fileName` | `string` | — | 输出的文件名（不含扩展名），最终生成 `<fileName>.esm.js` |
| `svgDir` | `string` | — | SVG 图标目录的 glob 匹配模式，匹配到的 SVG 文件会保持原始格式，不会被转为 base64 |

### 使用场景

ESM 格式适合发布到 npm 的组件库或工具库。使用方可以通过 `import` 引入，打包工具会自动进行 Tree Shaking，只打包实际用到的部分：

```javascript
// 使用方只引入需要的组件，未使用的不会被打包
import { Button, Input } from 'my-component-lib'
```

::: tip
发布 npm 包时，建议在 `package.json` 中通过 `module` 字段指向 ESM 产物路径，方便打包工具识别。
:::


## 静态资源与 SVG

Webpack 统一处理脚本、Vue 模板、样式中的图片、字体和音视频。普通资源不超过 2 KiB 时默认内联，更大的资源会写入对应的 `img`、`fonts` 或 `media` 目录。需要固定导入类型时可显式添加查询参数。

```js
import logoUrl from './logo.svg?url'
import inlinePng from './point.png?inline'
import Icon from './icon.svg?component'
```

| 导入方式 | 结果 |
| --- | --- |
| `?url` | 强制生成独立文件，导入值为访问地址 |
| `?inline` | 强制生成 data URL |
| `?component` | 把 SVG 编译为组件。纯 Vue 3 项目使用 Vue 模板编译器，React 项目使用 SVGR |
| 直接导入 SVG | Webpack 的 JS/TS 保留 React 组件用法。纯 Vue 3 项目、Vue 模板、CSS 和 `new URL` 按普通资源处理 |

`build2esm` 也支持以上三种显式查询。未加查询时仍使用原有 Rollup 图片和 SVG 插件，`svgDir` 相对于项目根目录解析。通过 `build2esm.assetsSubDirectory` 设置资源文件夹，`assetsPublicPath` 指定 URL 前缀，默认按模块相对位置解析文件。显式指定的 Rollup `output.assetFileNames` 优先。

### 部署目录

`assetsPublicPath` 只影响请求路径。`assetsSubDirectory` 是输出目录内的相对路径，禁止绝对路径和 `..`。内置 Webpack 文件名、分包、抽取的 CSS、图片、字体、媒体和 Web 应用的 `public` 文件使用该子目录。自定义 `output.filename` 等完整文件名仍由项目控制。

例如 `build.assetsPublicPath` 为 `https://cdn.example.com/site/`，`build.assetsSubDirectory` 为 `static/v2` 时，`public/data.json` 会复制到 `dist/static/v2/data.json`。线上 URL 为 `https://cdn.example.com/site/static/v2/data.json`。HTML 仍在 `dist` 下。相对部署可设置 `assetsPublicPath: './'`。

开发服务器使用 `dev.assetsPublicPath` 的路径部分。设置为 `/site/` 且 `dev.assetsSubDirectory` 为 `static` 时，页面、脚本和静态文件分别从 `/site/index.html`、`/site/static/index.js` 和 `/site/static/data.json` 访问。服务返回的 `pageUrl` 和 `url` 分别指向页面和实际编译的入口脚本。

## Node 模块构建（build2node）

`akfun build2node` 基于 **Rollup** 将项目构建为 Node 模块，适用于构建 CLI 工具或服务端脚本。

### 完整配置

```javascript
module.exports = {
  build2node: {
    input: './src/main.js',
    type: 'js',
    outDir: 'dist/cjs'
  }
}
```

### 配置项详解

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `input` | 字符串、数组或对象 | `./src/main.js` | 入口路径或具名入口 |
| `type` | 字符串 | `ts` | JavaScript 项目可用 `js` |
| `outDir` | 字符串 | `dist` | 输出目录，相对于项目根目录解析 |
| `format` | 字符串 | `cjs` | 支持 `cjs` 和 `esm` 等 Rollup 格式，显式 `.mjs` 文件在未指定格式时会选择 ESM |
| `fileName` | 字符串 | 按源模块名称 | 仅重命名入口，多入口时必须包含 `[name]` |
| `preserveModules` | 布尔值 | `true` | 保留模块结构。高级 `output` 配置仍按 Rollup 的默认值合并模块，可显式启用保留 |
| `output` | 对象或数组 | 自动生成 | 优先采用各项的 `format`、`file` 或 `entryFileNames`。多个输出不能写入同名模块 |

普通 CommonJS 项目仍将 `main.js` 输出为 `dist/main.js`。设置 `fileName: 'index'` 后输出为 `dist/index.js`。在声明了 `"type": "module"` 的包中，CommonJS 默认使用 `.cjs`。指定 `format: 'esm'` 和 `fileName: 'index'` 时，在模块包中使用 `.js`，其他情况下使用 `.mjs`。显式扩展名与格式冲突会阻止写入。

要用同一次构建发布两种格式，可配置下面的 `build2node`，并将项目的 `exports.import` 和 `exports.require` 分别指向这两个文件。

```javascript
module.exports = {
  build2node: {
    input: './src/main.js',
    type: 'js',
    output: [
      { file: 'dist/index.mjs', format: 'esm' },
      { file: 'dist/index.cjs', format: 'cjs' }
    ]
  }
}
```

### 使用场景

适合构建 Node CLI 工具或服务端脚本。构建后的产物可以直接通过 `node` 命令运行：

```javascript
// src/main.js
#!/usr/bin/env node
const { program } = require('commander')

program
  .version('1.0.0')
  .command('start')
  .action(() => {
    console.log('Hello from CLI!')
  })

program.parse(process.argv)
```

::: tip
发布 CLI 工具时，在 `package.json` 中通过 `bin` 字段指向构建产物，安装后即可作为命令行工具使用。
:::

## Node API 构建结果

`build('prod')`、`build('lib')`、`build2esm()` 和 `build2node()` 返回 Promise。完成时可立即读取产物。旧版 Webpack 成功回调仍接收场景配置，第二个参数为本次结果。

```js
const { createProject } = require('akfun')

async function compile(root) {
  try {
    const result = await createProject(root).build('prod')
    console.log(result.target, result.durationMs, result.files, result.warnings)
    return result.files
  } catch (error) {
    console.error(error.result?.errors || error.message)
    throw error
  }
}
```

`target` 使用配置节点名，`durationMs` 以毫秒计，`files` 是绝对路径列表。出现错误时 Promise 拒绝，异常的 `result` 保留目标、耗时和诊断信息。Node API 不会退出调用进程。

## 多个目标的输出与清理

原有目标仍可共用 `dist`。推荐为新项目分别指定 `build.assetsRoot`、`build2lib.assetsRoot`、`build2esm.outDir` 与 `build2node.outDir`。AKFun 在项目的 `node_modules/.cache/akfun/outputs.json` 记录各目标产物。构建可并行，最终写入阶段按项目加锁。

- Webpack 只清理同一目标、同一输出目录、内容没有被手工修改的历史产物。`output.clean: false` 可保留旧文件，`clean.keep` 和 `clean.dry` 仍有效。清空缓存后，无法识别归属的历史文件会保留。
- 不同目标尝试写入同一个已登记文件时，构建会报错。给冲突目标选择独立目录或文件名后重试。
- 编译器写盘失败时回滚本次已登记的产物。自定义插件直接调用文件系统写出的额外文件不在回滚范围。若构建进程被强制中止，先确认已无构建进程，再检查缓存下的 `writing` 备份目录，恢复需要的文件后移走该目录。
