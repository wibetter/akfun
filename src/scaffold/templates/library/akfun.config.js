const path = require('node:path');

const input = path.resolve(__dirname, 'src/index.js');

module.exports = {
  build2lib: {
    entry: { index: input },
    libraryName: 'MyLibrary',
    assetsRoot: path.resolve(__dirname, 'dist/umd')
  },
  build2esm: {
    input,
    type: 'js',
    output: { file: 'dist/esm/index.mjs', format: 'es' },
    compress: false
  },
  build2node: {
    input,
    type: 'js',
    outDir: 'dist/cjs',
    compress: false
  }
};
