const path = require('node:path');

// 构建器共用同一组扩展名。Webpack 生成匹配规则，Rollup 用 MIME 类型生成内联地址。
const formats = {
  img: {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    ico: 'image/x-icon',
    bmp: 'image/bmp',
    svg: 'image/svg+xml'
  },
  media: {
    mp4: 'video/mp4',
    webm: 'video/webm',
    ogg: 'audio/ogg',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    flac: 'audio/flac',
    aac: 'audio/aac',
    m4a: 'audio/mp4',
    mov: 'video/quicktime'
  },
  fonts: {
    woff: 'font/woff',
    woff2: 'font/woff2',
    eot: 'application/vnd.ms-fontobject',
    ttf: 'font/ttf',
    otf: 'font/otf'
  }
};
const mimeTypes = Object.assign(Object.create(null), ...Object.values(formats));

// 部署 URL 与写盘目录分开处理，避免路径拼接破坏 https:// 或 //cdn 前缀。
function publicPath(value = '/') {
  if (!value || value === 'auto' || value.endsWith('/')) return value;
  return value + '/';
}
function directory(value = '') {
  const sub = value.replace(/\\/g, '/');
  if (path.win32.isAbsolute(value) || sub.split('/').includes('..') || /[:?#]/.test(sub))
    throw new Error('assetsSubDirectory 必须位于输出目录内');
  return sub
    .split('/')
    .filter((part) => part && part !== '.')
    .join('/');
}
function assetsPath(filename, options = {}) {
  return path.posix.join(directory(options.assetsSubDirectory), filename);
}
function devPath(options) {
  const prefix = publicPath(options.assetsPublicPath);
  if (!prefix || prefix === 'auto') return '/';
  return new URL(prefix, 'http://localhost/').pathname;
}
module.exports = { formats, mimeTypes, directory, publicPath, assetsPath, devPath };
