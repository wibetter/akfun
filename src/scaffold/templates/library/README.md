# AKFun JavaScript 库

在 `src/index.js` 导出公共 API。运行 `npm install` 和 `npm run build` 后可通过 `require('.')` 调用示例函数。

| 命令 | 产物 |
| --- | --- |
| npm run build2lib | dist/umd/index.umd.js，浏览器全局名为 MyLibrary |
| npm run build2esm | dist/esm/index.mjs |
| npm run build2node | dist/cjs/index.js |

准备发布前请确认包名、版本、许可和公开范围，按需修改 `package.json` 的 `private` 字段。
