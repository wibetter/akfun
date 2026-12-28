# 快速开始

本节介绍两种使用 AKFun 的方式：从零创建新项目，以及在已有项目中集成。

## 方式一：创建新项目

适合从零开始搭建项目，AKFun 提供了交互式的项目创建流程。

### 1. 创建项目

运行 `akfun init` 按提示选择模板和目录。也可从以下命令中选择一条，目标目录必须为空或尚未创建。

```bash
akfun init -t react -d my-project
akfun init -t react-ts -d my-project
akfun init -t vue -d my-project
akfun init -t library -d my-project
```

四个模板均随 CLI 分发，生成文件时无需 Git 和网络。

### 2. 安装依赖

进入项目目录，安装项目依赖：

::: code-group

```bash [yarn]
cd my-project
yarn install
```

```bash [npm]
cd my-project
npm install
```

:::

### 3. 启动开发

React 和 Vue 应用使用项目本地的 CLI 启动开发服务器。

```bash
npm run dev
```

模板默认使用 3000 端口，实际地址以终端为准。执行 `npm run build` 生成 `dist/`。React + TypeScript 会在构建前执行 `npm run typecheck`。

库模板直接运行 `npm run build`，生成 `dist/umd/index.umd.js`、`dist/esm/index.mjs` 和 `dist/cjs/index.js`，也可以分别执行 `npm run build2lib`、`npm run build2esm`、`npm run build2node`。

## 方式二：在已有项目中使用

如果你已经有一个前端项目，可以将 AKFun 集成进来作为构建工具。

### 1. 安装 AKFun

将 AKFun 安装为项目的开发依赖：

::: code-group

```bash [yarn]
yarn add akfun --dev
```

```bash [npm]
npm install akfun --save-dev
```

:::

### 2. 初始化配置文件

在项目根目录生成 `akfun.config.js` 配置文件：

```bash
akfun config init
```

该命令会在项目根目录创建一份包含默认配置的 `akfun.config.js` 文件，你可以根据项目需要进行修改。

### 3. 配置 npm scripts

在 `package.json` 中添加以下脚本命令：

```json
{
  "scripts": {
    "dev": "akfun dev",
    "build": "akfun build",
    "build2lib": "akfun build2lib",
    "build2esm": "akfun build2esm"
  }
}
```

### 4. 开始使用

::: code-group

```bash [开发模式]
npm run dev
```

```bash [生产构建]
npm run build
```

```bash [构建 UMD 库]
npm run build2lib
```

```bash [构建 ESM 库]
npm run build2esm
```

:::

## 项目目录结构

以 React + TypeScript 为例，入口和组件对应以下文件。React 使用 JSX，Vue 3 使用 `index.js` 和 `App.vue`。

```text
my-project/
├── src/
│   ├── App.tsx
│   ├── index.tsx
│   ├── index.html
│   └── style.css
├── akfun.config.js
├── tsconfig.json
├── package.json
└── README.md
```

## 下一步

- [命令说明](/guide/commands) — 了解所有可用命令及其参数
- [配置文件说明](/config/overview) — 了解如何自定义配置
