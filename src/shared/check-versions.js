const semver = require('semver');
const { engines } = require('../../package.json');

module.exports = function checkVersions() {
  const npm = /^npm\/([^ ]+)/.exec(process.env.npm_config_user_agent || '');
  const versions = { node: process.versions.node, npm: npm?.[1] };

  for (const [name, version] of Object.entries(versions)) {
    if (version && !semver.satisfies(version, engines[name])) {
      throw new Error(`AKFun 需要 ${name} ${engines[name]}，当前版本为 ${version}`);
    }
  }
};
