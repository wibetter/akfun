# 开发配置

本节介绍 `akfun dev` 命令相关的开发服务器配置，包括端口、代理、HTTPS 等。

## 完整配置示例

```javascript
module.exports = {
  dev: {
    NODE_ENV: 'development',
    port: 80,
    autoOpenBrowser: true,
    assetsPublicPath: '/',
    assetsSubDirectory: '',
    hostname: 'localhost',
    cssSourceMap: false,
    https: false,
    proxyTable: {}
  }
}
```

## 配置项详解

### 基本设置

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `NODE_ENV` | `string` | `'development'` | 环境模式。`development` 模式下不会启用代码压缩，并开启更详细的错误提示和调试信息 |
| `port` | `number` | `80` | 开发服务器监听的端口号。如果端口被占用，可以更换为其他端口（如 `8080`、`3000`） |
| `autoOpenBrowser` | `boolean` | `true` | 启动后是否自动在浏览器中打开项目页面 |
| `hostname` | `string` | `'localhost'` | 开发服务器绑定的主机名。设为 `'0.0.0.0'` 可让同一局域网内的其他设备（如手机）通过 IP 地址访问 |
| `publicHost` | `string` | 根据监听地址推导 | 用于展示和打开页面的主机名或 IP，不含协议和端口 |
| `strictPort` | `boolean` | `false` | 端口被占用时直接失败 |
| `cssSourceMap` | `boolean` | `false` | 是否生成 CSS Source Map。开启后可在浏览器开发者工具中定位到原始 `.scss` / `.less` 源码位置，方便调试样式 |

### 静态资源路径

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| `assetsPublicPath` | `string` | `'/'` | 静态资源的引用根路径。所有资源的 URL 都会以此值为前缀，大多数情况下保持 `'/'` 即可 |
| `assetsSubDirectory` | `string` | `''` | 静态资源的二级路径，会拼接在 `assetsPublicPath` 之后，用于将静态资源放入子目录（如 `'static'`） |

## 接口代理

通过 `proxyTable` 配置接口代理，解决本地开发时的跨域问题。底层使用 [http-proxy-middleware](https://github.com/chimurai/http-proxy-middleware)。

代理功能在你有独立的后端 API 服务器，并且希望在同域名下发送 API 请求时非常有用。

### 基本用法

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/api': {
        target: 'http://api.example.com',  // 目标服务器地址
        changeOrigin: true                  // 修改请求头中的 Origin，避免后端校验来源时拒绝请求
      }
    }
  }
}
```

配置后，所有以 `/api` 开头的请求都会被代理到 `http://api.example.com`：

```
本地请求：http://localhost/api/users
实际请求：http://api.example.com/api/users
```

### 路径重写

如果后端接口没有 `/api` 前缀，可以通过 `pathRewrite` 去掉：

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/api': {
        target: 'http://api.example.com',
        changeOrigin: true,
        pathRewrite: {
          '^/api': ''  // 将 /api 前缀替换为空
        }
      }
    }
  }
}
```

```
本地请求：http://localhost/api/users
实际请求：http://api.example.com/users
```

### WebSocket 代理

如果需要代理 WebSocket 连接，设置 `ws: true`：

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/ws': {
        target: 'http://api.example.com',
        ws: true,
        changeOrigin: true
      }
    }
  }
}
```

### 多个代理

可以同时配置多个代理规则，将不同路径前缀的请求转发到不同的后端服务：

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/api': {
        target: 'http://api.example.com',
        changeOrigin: true
      },
      '/auth': {
        target: 'http://auth.example.com',
        changeOrigin: true
      },
      '/upload': {
        target: 'http://upload.example.com',
        changeOrigin: true
      }
    }
  }
}
```

### 代理到 HTTPS 后端

如果后端使用了自签名证书的 HTTPS，需要设置 `secure: false` 以接受无效证书：

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/api': {
        target: 'https://api.example.com',
        changeOrigin: true,
        secure: false  // 接受自签名证书
      }
    }
  }
}
```

::: tip
更多代理配置选项请参考 [Webpack DevServer Proxy 文档](https://www.webpackjs.com/configuration/dev-server/#devserver-proxy)。
:::

## 本地 HTTPS

HTTP 和 HTTPS 都绑定 `dev.hostname`，默认值为 `localhost`。监听 `0.0.0.0` 或 `::` 时，默认显示对应的回环地址。可通过 `publicHost` 指定浏览器使用的主机名。端口按 `PORT`、`dev.port`、协议默认值的顺序选取，默认 HTTP 为 80，HTTPS 为 443。实际地址与端口可从返回的 `address`、`port` 和 `origin` 查看。

```js
module.exports = {
  dev: {
    hostname: '127.0.0.1',
    port: 8443,
    https: true
  }
}
```

`https: true` 在每次启动时生成临时自签名证书，仅存放在进程内存。浏览器可能提示证书不受信任。需要稳定的证书时，使用已受开发环境信任并覆盖访问域名的证书。

```js
module.exports = {
  dev: {
    port: 8443,
    https: { key: './local/server.key', cert: './local/server.pem' }
  }
}
```

`key` 与 `cert` 必须同时提供，支持相对项目根目录的文件路径、绝对路径、PEM 字符串和 Buffer。还可指定 `ca` 与 `passphrase`。请把私钥放在版本控制范围之外。文件无法读取或密钥不匹配时，服务会在监听前停止。Node 客户端可将服务返回的公开证书 `certificate` 用于验证本次临时 HTTPS 连接。

## Node API 启停服务

`await dev(config)` 在第一次编译完成且服务成功监听后返回。返回值中的 `url` 保留首个脚本地址，`pageUrl` 为页面地址，`origin` 和 `port` 使用实际监听端口。原有 `dev(config, tag, callback)` 仍然可用，回调收到同一个对象。

```js
const { createProject } = require('akfun')

async function preview(root) {
  const app = createProject(root)
  const service = await app.dev({
    webpack: { entry: { index: './src/index.js' } },
    dev: { port: 3000, autoOpenBrowser: false }
  })
  try {
    const response = await fetch(service.pageUrl)
    return await response.text()
  } finally {
    await service.close()
  }
}
```

关闭会停止接收新连接，断开热更新和已有连接，停止文件监听并等待编译器关闭。多次调用 `close()` 返回同一个 Promise。启动失败时自动清理，CLI 收到 SIGINT 或 SIGTERM 后也会关闭服务。设置 `dev.strictPort: true` 时端口占用将直接报错。默认尝试后续可用端口，读取环境变量 `PORT` 后不会写回宿主进程。

## 监听、热更新与整页刷新

`dev.watch` 控制是否监听磁盘变更，默认开启。`dev.hot` 控制热模块替换（HMR），默认开启。`dev.liveReload` 控制整页刷新，默认与 `hot` 相同。如果同时提供 `hot` 和旧选项 `closeHotReload`，以 `hot` 为准。服务返回值的 `config` 包含三个开关的实际值。

| `dev` 选项 | 修改源码后的行为 |
| --- | --- |
| `{}` | HMR，无法热替换时允许整页刷新 |
| `{ hot: true, liveReload: false }` | 仅 HMR |
| `{ hot: false, liveReload: true }` | 编译成功且内容变化后通知浏览器刷新页面 |
| `{ closeHotReload: true }` 或 `{ hot: false }` | 继续编译，手动刷新可查看新内容 |
| `{ watch: false }` | 停止监听，仅提供首次编译结果，同时禁用两种浏览器更新方式 |

`watch` 控制编译器的源文件监听。`public` 下的文件通过静态路由直接读取。
