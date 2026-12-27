const { legacyFiles } = require('.');
const { getValidEntries } = require('./getValidEntries');

module.exports = () => ({
  ...legacyFiles('.html', 'src/pages'),
  ...Object.fromEntries(Object.entries(getValidEntries()).map(([name, page]) => [name, page.html]))
});
