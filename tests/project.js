const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

module.exports = function project(t, files = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-project-')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const resolve = (...parts) => path.resolve(root, ...parts);
  function write(file, data) {
    fs.mkdirSync(path.dirname(resolve(file)), { recursive: true });
    fs.writeFileSync(
      resolve(file),
      typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data)
    );
  }
  for (const [name, data] of Object.entries(files)) write(name, data);
  return {
    root,
    resolve,
    write,
    read: (file) => fs.readFileSync(resolve(file), 'utf8'),
    exists: (file) => fs.existsSync(resolve(file)),
    cli: (...args) =>
      spawnSync(process.execPath, [require.resolve('../bin/akfun'), ...args], {
        cwd: root,
        encoding: 'utf8',
        timeout: 60000
      }),
    get api() {
      return require('..').createProject(root);
    }
  };
};
