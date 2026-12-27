# 发布前验证

在 AKFun 仓库根目录运行以下命令。安装、下游依赖解析和审计需要联网。验证只在临时目录生成包、项目和文档，不会执行 npm 发布、推送 Git 标签或更新仓库里的 `html/`。

```sh
npm ci
npm run browser:install
npm run release:verify
```

macOS 已安装 Google Chrome 时可跳过浏览器安装。也可以用环境变量 `AKFUN_CHROME` 指定本机 Chrome 可执行文件。Linux CI 使用 `npm run browser:install -- --with-deps` 安装 Chromium 和系统依赖。

## 分项运行

| 命令 | 验证内容 |
| --- | --- |
| `npm test` | 配置、构建、产物归属、开发服务、资源、类型和扩展模块的回归测试 |
| `npm run verify:docs` | 在隔离目录构建 VitePress，检查关键页面和链接 |
| `npm run verify:deps` | 验证当前依赖树和锁文件审计结果，保留完整报告 |
| `npm run test:templates` | 打包并检查文件清单，在空项目安装 tarball，用安装后的 CLI 创建四种项目，分别安装并构建 |
| `npm run test:browser` | 在模板验收基础上打开三个应用的生产页面和开发服务，检查样式、按钮交互、资源重试和文件修改后的整页刷新 |
| `npm run verify:package` | 一次完成打包、下游安装、模板构建、浏览器测试和下游依赖审计 |

每次下游安装后都会比对锁文件里的 `integrity` 与 `npm pack` 返回的值，避免误用注册表中相同版本的旧包。库模板使用真实的 `require`、`import`、UMD 入口和包的条件导出验证功能。若任一步失败，先检查对应命令输出并修复，再执行完整流程。

## CI 矩阵

GitHub Actions 会在推送、拉取请求和手动触发时运行 `.github/workflows/ci.yml`。Linux 覆盖 Node 22.22.3、24.15.0 和 26.x，Windows 使用 24.x，macOS 使用 22.x。各环境执行锁文件安装、依赖树检查和测试。独立任务在 Linux 执行文档构建、根项目审计、打包和 Chromium 验收。工作流仅申请仓库内容读取权限。

## 审计报告

本地报告存放在 `reports/akfun/`，已加入 Git 忽略规则。CI 保留 14 天。每个 `*-tree.json` 对应 `npm ls --all`，`*-audit.json` 记录完整告警和影响路径，`*-policy.json` 列出命中的已知公告和需要阻止的告警。`tarball.json` 记录本次包的文件和校验值。

新增高危、任何严重告警、无法追溯的高危依赖、依赖树异常和审计服务故障都会导致验证失败。中低危项保留在完整报告中。高危基线位于 `scripts/audit-baseline.json`，只匹配指定公告与确切版本，关联父包的重复计数仍显示在原始报告中。以下风险仍待上游兼容升级。

| 依赖 | 已知版本 | 对应公告 |
| --- | --- | --- |
| `domutils` | 2.8.0、3.2.2 | [GHSA-42h4-gpjh-8xhf](https://github.com/advisories/GHSA-42h4-gpjh-8xhf)、[GHSA-67qx-9g9r-35qr](https://github.com/advisories/GHSA-67qx-9g9r-35qr) |
| `parse5` | 7.3.0 | [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) |

升级时对照根项目、空白消费项目和四种模板的实际依赖树，用 `npm explain domutils` 和 `npm explain parse5` 查找来源。优先升级引入它们的上游包，在所有安装结果中确认公告消失后移除对应的基线条目。通过验证仍需结合报告评估已知风险。
