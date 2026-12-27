# 历史配置索引

当前发布配置以仓库根目录的 `package.json` 和 `package-lock.json` 为准。CLI 初始化用的最小配置位于 `src/scaffold/config/akfun.config.js`。项目模板和 React TypeScript 的 `tsconfig.json` 位于 `src/scaffold/templates/`。Webpack 和 Rollup 的 Babel 选项统一来自 `src/core/config/babel.config.js`。

如需追溯旧版依赖快照或未被命令读取的配置样例，可以从清理前的提交读取。以下命令只显示历史内容。

```sh
git show f5c7e5b:docs/archive/akfun-package-1.x.json
git show f5c7e5b:docs/archive/akfun-package.json
git show f5c7e5b:src/core/config/.babelrc
git show f5c7e5b:src/core/config/tsconfig.json
git ls-tree -r f5c7e5b src/scaffold/config/
```

此目录保留早期文章供查阅，不参与文档构建和 npm 打包。
