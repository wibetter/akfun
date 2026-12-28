# 调试与排查

本节介绍 AKFun 配置管理系统的调试技巧和常见问题的解决方案。

## 开启调试模式

在命令行运行 `AKFUN_DEBUG=true akfun dev`，或在调用 Node API 前设置 `process.env.AKFUN_DEBUG = 'true'`。启用后，配置加载成功时会输出项目根目录、配置来源、开发端口、代理数量、生产输出目录和代码检查开关等摘要。可用 `true`、`1`、`yes` 开启。未设置、留空、`false`、`0`、`no`、`off` 均关闭，其他非空值沿用原有的开启行为。

## 导出当前配置

使用 [akfun inspect](../guide/commands.md#akfun-inspect) 查看 Webpack 的实际入口、页面模板和输出规则。查看合并后的 AKFun 项目配置可使用 `exportConfig()`。

```javascript
const { configManager } = require('akfun')
configManager.resolveConfig()
const filename = configManager.exportConfig('./debug/current-config.json')
if (filename) console.log(filename)
```

两个入口都生成诊断快照，函数、正则、二进制内容及循环引用以文本形式标注。导出会隐藏常见凭据字段。不要直接公开未经检查的完整配置。

## 常见问题

### 配置文件未找到

自动查找未找到文件时使用默认配置。指定路径不存在、文件无法解析或验证失败时会终止任务。

**可能原因：**

1. 配置文件不在项目根目录
2. 配置文件名拼写错误
3. 使用了不支持的配置文件格式

**解决方案：**

- 确认配置文件位于项目根目录（即 `package.json` 所在目录）
- 检查文件名是否为以下之一：`akfun.config.js`、`akfun.config.json`、`.akfunrc.js`、`.akfunrc.json`
- 如果配置文件在其他位置，使用绝对路径加载：

```javascript
configManager.loadUserConfig('/absolute/path/to/config.js')
```

### 配置验证失败

配置校验失败时，错误会列出具体字段。

**解决方案：**

1. 仔细阅读错误信息，定位具体的配置项
2. 检查配置项的值类型是否正确（参考 [配置验证](/config-manager/validation)）
3. 对照默认配置的格式进行修正
4. 导出配置进行对比：

```javascript
configManager.exportConfig('./debug/config.json')
```

### 配置合并结果不符合预期

**现象：** 某些配置项的值不是你期望的

**排查步骤：**

1. 分别查看默认配置和用户配置：

```javascript
console.log('默认配置:', configManager.getDefaultConfig())
console.log('用户配置:', configManager.getUserConfig())
console.log('合并结果:', configManager.getConfig())
```

2. 数组按用户配置整体替换。

```javascript
// 默认配置
{ extensions: ['.js', '.jsx', '.vue', '.json'] }

// 用户配置
{ extensions: ['.ts', '.tsx'] }

// 合并结果（数组直接覆盖）
{ extensions: ['.ts', '.tsx'] }
```

如果需要在默认数组基础上追加，请手动包含默认值：

```javascript
module.exports = {
  webpack: {
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.vue', '.json']
    }
  }
}
```

### 端口被占用

默认从配置端口开始尝试后续可用端口，设置 `dev.strictPort: true` 时直接报错。检查启动日志中的实际监听地址、环境变量 `PORT` 和配置中的 `dev.port`。需要固定端口时，先确认占用者并正常关闭对应服务，或选择新的端口。用 Node API 启动的服务可通过 `await service.close()` 释放端口。

### 代理不生效

**现象：** 配置了 `proxyTable` 但接口请求没有被代理

**排查步骤：**

1. 确认请求路径与代理规则匹配
2. 检查目标服务器是否可访问
3. 开启调试模式查看代理日志
4. 确认 `changeOrigin` 是否设置为 `true`

```javascript
module.exports = {
  dev: {
    proxyTable: {
      '/api': {
        target: 'http://api.example.com',
        changeOrigin: true,  // 确保设置为 true
        logLevel: 'debug'    // 开启代理调试日志
      }
    }
  }
}
```
