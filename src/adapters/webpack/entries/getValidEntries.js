const { scanPages, adjacentTemplate } = require('.');

// 兼容旧接口，只返回存在相邻模板的页面。
function getValidEntries(root) {
  return Object.fromEntries(
    Object.entries(scanPages(root)).flatMap(([name, js]) => {
      const html = adjacentTemplate(js);
      return html ? [[name, { js, html }]] : [];
    })
  );
}
module.exports = { getValidEntries };
