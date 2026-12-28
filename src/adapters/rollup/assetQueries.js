const path = require('node:path');
const { isVueProject, vueSvg } = require('../svg');
const fs = require('node:fs/promises');
const { publicPath, directory, mimeTypes } = require('../../core/config/assets');

// 显式查询优先于旧的 svgDir 和图片插件。没有查询的导入仍走原来的插件链。
module.exports = function assetQueries(options, svg) {
  const prefix = publicPath(options.assetsPublicPath || '');
  const folder = directory(options.assetsSubDirectory);
  const references = new Set();
  const match = /^(.*\.([a-z0-9]+))\?(url|inline|component)$/i;
  return {
    name: 'akfun-asset-queries',
    async resolveId(request, importer) {
      const parts = request.match(match);
      if (!parts || !mimeTypes[parts[2].toLowerCase()]) return null;
      const resolved = await this.resolve(parts[1], importer, { skipSelf: true });
      if (!resolved || resolved.external) return null;
      return resolved.id + '?' + parts[3];
    },
    async load(id) {
      const parts = id.match(match);
      if (!parts) return null;
      const [, file, ext, mode] = parts;
      const mime = mimeTypes[ext.toLowerCase()];
      if (!mime) return null;
      this.addWatchFile(file);
      if (mode === 'component') {
        if (mime !== 'image/svg+xml') this.error('仅 SVG 支持 ?component');
        if (isVueProject()) return vueSvg(await fs.readFile(file, 'utf8'), file);
        return svg.transform.call(this, '', file);
      }
      const source = await fs.readFile(file);
      if (mode === 'inline') {
        return (
          'export default ' +
          JSON.stringify('data:' + mime + ';base64,' + source.toString('base64'))
        );
      }
      const ref = this.emitFile({ type: 'asset', name: path.basename(file), source });
      references.add(ref);
      return 'export default import.meta.ROLLUP_FILE_URL_' + ref;
    },
    outputOptions(output) {
      if (folder && output.assetFileNames === undefined)
        return { ...output, assetFileNames: folder + '/[name]-[hash][extname]' };
    },
    resolveFileUrl({ fileName, referenceId }) {
      if (references.has(referenceId) && prefix && prefix !== 'auto')
        return JSON.stringify(prefix + fileName);
      return null;
    }
  };
};
