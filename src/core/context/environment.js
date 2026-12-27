const isDevelopmentEnv = () => process.env.NODE_ENV === 'development';
const isProductionEnv = () => process.env.NODE_ENV === 'production';

function getOption(name, argv = process.argv.slice(2)) {
  let value = '';
  const flag = '--' + name;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--') break;
    if (argv[i].startsWith(flag + '=')) value = argv[i].slice(flag.length + 1);
    else if (argv[i] === flag && argv[i + 1] && !argv[i + 1].startsWith('-')) value = argv[++i];
  }
  return value;
}
module.exports = { isDevelopmentEnv, isProductionEnv, getOption };
