# 多页面与模板

AKFun 支持多页面应用（MPA）的开发与构建，本节介绍多页面模式的配置方式和模板机制。

## 多页面入口

### 手动配置多入口

在 `webpack.entry` 中配置多个入口文件。入口名决定 HTML 的相对路径，例如 `account/detail` 会生成 `account/detail.html`。

```javascript
module.exports = {
  webpack: {
    entry: {
      index: './src/pages/index/main.js',
      about: './src/pages/about/main.js',
      contact: './src/pages/contact/main.js'
    }
  }
}
```

### 自动扫描入口

省略 `entry` 或指定空对象 `{}` 时，AKFun 自动识别 `src/pages` 下的页面。开发和生产环境共用相同规则。

- 顶层的 `.js`、`.jsx`、`.ts` 和 `.tsx` 文件以文件名为入口名。跳过声明文件、隐藏目录和 `node_modules`。
- 子目录仅识别上述扩展名的 `main` 或 `index` 文件，以相对目录命名。页面内的其他组件不会单独生成 HTML。
- 多个文件对应相同入口名时，构建会列出冲突路径，请改为显式入口或调整文件名。
- 显式指定的本地文件不存在时会报错。为兼容旧模板，单入口 `{ index: './src/index.js' }` 缺失且能找到页面时仍会提示并回退。设置 `webpack.fallbackToPages: false` 可关闭该行为，设置为 `true` 可为其他单文件入口启用回退。各场景的同名选项优先。

例如下面的目录会生成 `index.html`、`about.html` 和 `contact.html`。

```
src/
└── pages/
    ├── index/
    │   ├── main.js      ← 自动识别为入口
    │   └── index.html   ← 自动匹配为模板
    ├── about/
    │   ├── main.js      ← 自动识别为入口
    │   └── index.html   ← 自动匹配为模板
    └── contact/
        └── main.tsx     ← 自动识别为入口（使用默认模板）
```

## 模板机制

### 模板优先级

入口包含多个文件时，取最后一个文件匹配模板。AKFun 依次查找下列文件，选取首个匹配项。

1. 入口旁边的同名 HTML，例如 `about.tsx` 对应 `about.html`。
2. 入口名为 `main` 时，同目录下的 `index.html`。
3. `webpack.template` 指定的模板。
4. 项目的 `src/index.html`。
5. AKFun 内置模板。

### 自定义模板

通过 `webpack.template` 指定全局自定义模板：

```javascript
module.exports = {
  webpack: {
    template: './src/custom-template.html'
  }
}
```

### 模板示例

一个典型的页面模板：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= htmlWebpackPlugin.options.title %></title>
</head>
<body>
  <div id="app"></div>
  <!-- Webpack 会自动注入打包后的 JS 和 CSS -->
</body>
</html>
```

## 使用范围

| 构建命令 | 是否使用模板 | 说明 |
|---------|------------|------|
| `akfun dev` | ✅ 是 | 开发模式使用模板生成页面 |
| `akfun build` | ✅ 是 | 生产构建使用模板生成页面 |
| `akfun build2lib` | ❌ 否 | 库构建不向页面注入打包产物 |
| `akfun build2esm` | ❌ 否 | ESM 构建不涉及页面模板 |
| `akfun build2node` | ❌ 否 | Node 模块构建不涉及页面模板 |

::: tip
`build2lib`、`build2esm`、`build2node` 构建的是库或模块，不需要 HTML 页面模板。
:::
