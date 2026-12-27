// 手动示例，在指定的空目录中生成 Vue 项目。
const init = require('../src/scaffold');

if (require.main === module) {
  init('vue', process.argv[2] || 'akfun-demo').catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
