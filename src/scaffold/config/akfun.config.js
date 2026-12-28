const path = require('node:path');

// 其余选项由 AKFun 默认配置提供。多页面项目可以删除 entry，改用 src/pages。
module.exports = {
  webpack: {
    entry: { index: './src/index.js' }
  },
  dev: {
    port: 3000,
    autoOpenBrowser: true,
    proxyTable: {}
  },
  // 可选库构建。请根据实际源码调整入口，各目标使用独立目录。
  build2lib: { assetsRoot: path.resolve(__dirname, 'dist/umd') },
  build2esm: { input: './src/main.js', type: 'js', outDir: 'dist/esm' },
  build2node: { input: './src/main.js', type: 'js', outDir: 'dist/cjs' }
};
