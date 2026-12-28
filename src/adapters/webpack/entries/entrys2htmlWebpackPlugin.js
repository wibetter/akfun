const HtmlWebpackPlugin = require('html-webpack-plugin');
const { template } = require('.');

module.exports = function htmlPlugins(entries, customTemplate) {
  return Object.entries(entries).map(
    ([name, entry]) =>
      new HtmlWebpackPlugin({
        filename: name + '.html',
        template: template(entry, customTemplate),
        chunks: ['vendor', 'common', name],
        inject: 'body',
        minify: false,
        chunksSortMode: 'auto'
      })
  );
};
