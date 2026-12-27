# AKFun 目录结构说明

本文介绍 AKFun 仓库的源码组织和模块职责。使用 `akfun init` 创建的业务项目有独立的目录结构，示例见[快速开始](./quick-start.md)。

## 目录总览

```text
akfun/
├── bin/
│   └── akfun.js              # 命令入口，检查运行环境并启动 CLI
├── src/
│   ├── cli/                  # 命令注册、参数解析、终端交互
│   ├── api/                  # Node.js 包入口，组织对外导出
│   ├── core/
│   │   ├── config/           # 默认配置、用户配置加载、合并与校验
│   │   ├── context/          # 项目根目录、路径解析、构建信息
│   │   └── build/            # 构建任务调度、配置导出
│   ├── adapters/
│   │   ├── webpack/          # Webpack 配置、入口解析、编译和产物管理
│   │   └── rollup/           # Rollup 配置、编译、输出和输入保护
│   ├── dev/                  # 开发服务器、热更新客户端和本地 HTTPS 配置
│   ├── scaffold/             # 项目初始化、模板选择、项目文件生成
│   │   ├── config/           # config init 使用的配置样例
│   │   └── templates/        # 应用与库模板，以及共享的 HTML、样式等文件
│   ├── integrations/         # 云存储客户端和 Babel 插件扩展
│   ├── browser/              # 浏览器端资源加载工具
│   └── shared/               # 版本检查、对象合并、类型判断等通用工具
├── build.js、config.js、dev.js、utils.js   # npm 子路径入口，转发到 src/api/
├── browser.js、browser.d.ts  # 浏览器入口和类型声明
├── oss/                      # 阿里云和百度云入口
├── tests/                    # 单元测试、CLI 回归、模板安装与构建验收
└── docs/                     # VitePress 文档源文件和历史资料
```

顶层的 `package.json` 定义了命令、Node.js 入口和 npm 包内容。`docs/.vitepress/config.mts` 管理文档站导航，默认构建目录为 `html/`。`docs/archive/` 保存历史说明和旧版配置的 Git 索引，文档站和 npm 包均排除此目录。

## 命令与模块的对应关系

命令行从 `bin/akfun.js` 进入 `src/cli/index.js`，程序调用从 `require('akfun')` 进入 `src/api/index.js`。两种入口使用相同的构建任务和开发服务器。

| CLI 命令 | Node API 调用 | 主要执行路径（相对于 `src/`） |
| --- | --- | --- |
| `init` | 仅 CLI | `scaffold/index.js` 选择模板、生成文件和项目清单 |
| `config init` | 仅 CLI | `scaffold/akfunConfigInit.js` 复制 `scaffold/config/akfun.config.js` |
| `dev` | `dev(config)` | `dev/index.js` 启动服务，使用 `adapters/webpack/webpack.dev.conf.js` |
| `build` | `build('prod', config)` | `core/build` 选择 Webpack 生产配置并启动编译 |
| `build2lib` | `build('lib', config)` | `core/build` 选择 Webpack 库配置，输出 UMD |
| `build2esm` | `build2esm(config)` | `core/build` 选用 `adapters/rollup/rollup.config.js`，默认输出 ESM |
| `build2node` | `build2node(config)` | `core/build` 选用 `adapters/rollup/rollup.node.config.js`，默认输出 CommonJS |
| `inspect` | `inspect('dev')` 等 | `core/build/inspect.js` 导出 `dev`、`build` 或 `lib` 的 Webpack 配置 |

业务代码通过包根入口使用公开 API。旧的 `akfun/module/*`、`akfun/src/utils/*` 等内部路径已调整，直接引用这些文件的调用方需要更新。下例使用项目根目录解析工具和配置读取接口。

```js
const { resolve, getCurWebpackConfig } = require('akfun');

console.log(resolve('src'));
const devConfig = getCurWebpackConfig('dev');
console.log(devConfig.entry);
```

### 按需加载

在 CommonJS 和 ESM 中导入包时不会执行项目配置。构建器在开始对应任务时加载，云 SDK 在实例化对应客户端时加载。包根入口继续提供原有 API，工具集还可单独引入。

| 入口 | 常用接口 |
| --- | --- |
| `akfun/utils.js` | `resolve`、`getConfigObj`、`deepMergeConfig` |
| `akfun/config.js` | `getCurWebpackConfig`、`validateConfig`、`createWebpackBaseConfig`、`webpackBaseConfigPath` |
| `akfun/build.js` | `build`、`build2esm`、`build2node`、`inspect` |
| `akfun/dev.js` | `dev` |
| `akfun/browser.js` | `loadRemoteJs`、`loadRemoteCSS` 及 Promise 版本 |
| `akfun/oss/ali.js`、`akfun/oss/baidu.js` | 两种存储客户端构造器 |

CommonJS 可以省略子路径末尾的 `.js`，原生 ESM 请保留扩展名。历史属性 `curWebpackBaseConfPath` 仍提供配置对象，首次读取其字段时才生成快照。新代码可以明确区分配置文件路径和本次配置。

```js
import { webpackBaseConfigPath, createWebpackBaseConfig } from 'akfun/config.js'

console.log(webpackBaseConfigPath)
const config = createWebpackBaseConfig({ webpack: { entry: './src/index.js' } })
console.log(config.entry)
```

### 浏览器资源

```js
import { loadRemoteJsPromise, loadRemoteCSSPromise } from 'akfun/browser.js'

const loaded = await loadRemoteJsPromise('/widgets.js', { timeout: 15000 })
if (loaded) await loadRemoteCSSPromise('/widgets.css')
```

同一文档中，相同类型和绝对地址的并发请求只插入一个节点，首个请求决定超时，默认 30 秒。成功返回 `true`，失败、超时或没有 DOM 时返回 `false`。加载完成后清理监听和计时器，失败时移除 AKFun 新建的节点，原地址可重试。已由其他代码加载的脚本可以用 `script-load-status="true"` 标注完成。原有回调式 `loadRemoteJs(url, callback)` 和 `loadRemoteCSS(url)` 仍可用。

### 对象存储

```js
const Ali = require('akfun/oss/ali')
const store = new Ali(endpoint, bucket, accessKeyId, accessKeySecret)
try {
  await store.upload('/static/app.js', './dist/app.js')
  const resource = await store.get('static/app.js')
  console.log(resource?.headers)
} finally {
  await store.close()
}
```

`require('akfun/oss/baidu')` 使用 `endpoint, bucket, ak, sk`，方法与阿里云相同。上传和查询统一去掉前导斜杠和查询参数。对象不存在时 `exists()` 返回 `false`，`get()` 返回 `undefined`。鉴权、超时、存储桶错误会拒绝 Promise，请在调用方捕获。`close()` 会等待已开始的请求并释放自有资源，关闭后拒绝新请求。第五个参数可传入 `{ client }` 复用已有 SDK 客户端，默认保留外部客户端，设置 `closeClient: true` 后由适配器调用其 `close()` 或 `destroy()`。

## 修改功能时从哪里入手

### 构建与配置

以 `akfun build` 为例，CLI 传入 `prod`，`core/build/index.js` 调用 `core/config/index.js` 加载并校验配置，然后根据任务类型选择适配器。Webpack 适配器生成配置，检查输出路径，调用编译器并处理构建结果。

- **新增配置项**时检查 `core/config/default.config.js`、`ConfigManager.js` 和 `configValidator.js`。面向用户的配置示例放在 `docs/config/`。
- **调整多页入口和 HTML 模板**时查看 `adapters/webpack/entries/` 和 `webpack.base.conf.js`。开发与生产配置都可以使用 `scaffold/templates/index.html` 作为默认模板。
- **调整产物处理**时查看 `core/build/outputs.js` 的归属和回滚逻辑，以及 `adapters/webpack/prepareOutput.js` 和 `adapters/rollup/protectInputs.js` 的保护规则。修改后运行 `tests/build.test.js`，确认失败场景下已有文件得到保护。
- **调整开发服务器**时查看 `dev/index.js` 的代理、静态文件和中间件配置。热更新脚本在 `dev/client.js`，由开发环境的 Webpack 配置注入页面入口。
- **调整配置诊断**时查看 `core/build/inspect.js` 和 `core/config/snapshot.js`。扫描和模板选择使用构建器的实际结果。旧的 `jsEntries`、`getValidEntries` 等入口继续转发到共享的页面逻辑。

### 项目模板与扩展

`scaffold/index.js` 维护模板注册信息，组装新项目的 `package.json`。`templates/react/`、`templates/react-ts/` 和 `templates/vue/` 复用应用级文件，`templates/library/` 维护库专用的构建脚本和导出声明。添加模板时同步更新注册信息、模板源文件、初始化测试和安装构建验收。

`integrations/oss/` 封装云存储 SDK，`integrations/babel/` 存放 Babel 扩展。`browser/index.js` 可独立打包，`browser/loadAsset.ts` 兼容旧的类型引用。多个模块可以复用、且不依赖具体编译器的函数放在 `shared/`。

### 路径与打包

- **业务项目路径**通过 `core/context` 从命令执行目录解析，包括入口、用户配置和输出目录。
- **AKFun 自带资源**通过模块自身的 `__dirname` 或 `require.resolve` 定位，包括模板、检查规则和热更新客户端。新增资源时检查安装后的文件路径。
- **npm 包**通过 `package.json` 的 `files` 字段收录 `bin/` 和 `src/`，以及 npm 自动包含的包清单、README 等文件。测试、文档和历史清单留在仓库中。

## 本地验证

在仓库根目录执行以下命令。

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | Node API、初始化、构建保护和运行时资源路径 |
| `npm run test:templates` | 打包后独立安装四个内置模板并构建，需可用的 npm 源或缓存 |
| `npm pack --dry-run` | 检查 npm 包实际收录的文件 |
| `npm run docs:dev` | 本地预览文档 |
| `npm run docs:build` | 构建文档站并检查链接，默认会写入 `html/` |
