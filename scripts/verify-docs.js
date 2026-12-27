const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'akfun-docs-'));
try {
  const cli = path.join(
    path.dirname(require.resolve('vitepress/package.json')),
    'bin/vitepress.js'
  );
  execFileSync(process.execPath, [cli, 'build', 'docs', '--outDir', dir], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit'
  });
  for (const file of ['index.html', 'guide/project-structure.html', 'config/build.html'])
    assert.ok(fs.existsSync(path.join(dir, file)), file);
} finally {
  fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
