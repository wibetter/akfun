# AKFun 文档目录

了解仓库模块划分、命令执行路径与维护方式，请看 [AKFun 目录结构说明](./guide/project-structure.md)。

```text
akfun/
└── docs/                        ← VitePress 文档站
    ├── .vitepress/config.mts    ← VitePress 配置（导航、侧边栏、搜索）
    ├── index.md                 ← 首页（Hero + Features 卡片）
    ├── faq.md                   ← 常见问题
    ├── guide/                   ← 入门指南
    │   ├── introduction.md      ← 简介（特性、架构、适用场景）
    │   ├── installation.md      ← 安装（全局/项目内，环境要求）
    │   ├── quick-start.md       ← 快速开始（新建项目/已有项目）
    │   ├── commands.md          ← 命令说明
    │   └── project-structure.md ← AKFun 源码结构与模块职责
    ├── config/                  ← 配置指南
    │   ├── overview.md          ← 配置文件说明（格式、优先级、查找顺序）
    │   ├── basic.md             ← 基础配置（入口、别名、模板、环境变量等）
    │   ├── dev.md               ← 开发配置（端口、代理、HTTPS）
    │   ├── build.md             ← 构建配置（build/build2lib/build2esm/build2node）
    │   └── advanced.md          ← 高级配置（Loader/Plugin/Babel/PostCSS/Externals）
    ├── config-manager/          ← 配置管理（v5.2.0+，基于配置管理使用指南.md 扩展）
    │   ├── overview.md          ← 概述
    │   ├── api.md               ← ConfigManager API 完整参考
    │   ├── validation.md        ← 配置验证规则与错误处理
    │   ├── examples.md          ← 实践示例（编程式构建、多项目批量构建等）
    │   └── debugging.md         ← 调试技巧与常见问题排查
    ├── archive/                 ← 历史资料，文档站构建时排除
    └── advanced/
        └── multi-page.md        ← 多页面与模板机制
```
