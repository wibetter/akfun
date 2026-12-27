const fs = require('node:fs');
const path = require('node:path');

// 在 Rollup 确定最终 chunk 名后比较，包含 preserveModules 产生的间接依赖文件。
module.exports = {
  name: 'akfun-protect-inputs',
  generateBundle: {
    order: 'post',
    handler(output, bundle) {
      const dir = output.dir || path.dirname(output.file);
      for (const fileName of Object.keys(bundle)) {
        const file = path.resolve(dir, fileName);
        if (!fs.existsSync(file)) continue;
        const realFile = fs.realpathSync(file);
        if (this.getModuleInfo(file) || this.getModuleInfo(realFile)) {
          this.error(`构建产物会覆盖输入文件，请调整输出目录 ${file}`);
        }
      }
    }
  }
};
