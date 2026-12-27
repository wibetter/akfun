const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const baseline = require('./audit-baseline.json');

const reportDir = path.resolve(__dirname, '../reports/akfun');
function save(name, data) {
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, name + '.json'), JSON.stringify(data, null, 2) + '\n');
}

// 只按底层公告和实际安装版本匹配，不豁免父包，也不把审计服务故障当成零告警。
function evaluateAudit(report, lock) {
  if (
    report?.auditReportVersion !== 2 ||
    report.error ||
    !report.metadata?.vulnerabilities ||
    !report.vulnerabilities ||
    !lock?.packages
  )
    throw new Error('无法读取 npm audit 结果或锁文件');
  const known = [],
    blocked = [];
  for (const [name, item] of Object.entries(report.vulnerabilities)) {
    for (const via of item.via) {
      if (typeof via === 'string' || !['high', 'critical'].includes(via.severity)) continue;
      const id = via.url?.split('/').at(-1);
      const versions = [...new Set(item.nodes.map((node) => lock.packages[node]?.version))];
      const entry = { name, id, severity: via.severity, versions, url: via.url };
      const rule = Object.hasOwn(baseline, name) && baseline[name];
      if (
        via.severity === 'high' &&
        rule &&
        rule.advisories.includes(id) &&
        versions.length &&
        versions.every((v) => rule.versions.includes(v))
      )
        known.push(entry);
      else blocked.push(entry);
    }
  }
  const { high, critical } = report.metadata.vulnerabilities;
  if (!Number.isInteger(high) || !Number.isInteger(critical)) throw new Error('审计结果不完整');
  // npm 把上游依赖一同计入 high。每条高危依赖链都必须能追溯到一条实际公告。
  const traced = new Set([...known, ...blocked].map((item) => item.name));
  const parents = Object.entries(report.vulnerabilities);
  let size;
  do {
    size = traced.size;
    for (const [name, item] of parents) {
      if (item.via.some((via) => typeof via === 'string' && traced.has(via))) traced.add(name);
    }
  } while (size !== traced.size);
  const untraced = parents
    .filter(([name, item]) => item.severity === 'high' && !traced.has(name))
    .map(([name]) => name);
  if (critical > 0 || high > traced.size || untraced.length)
    blocked.push({ high, critical, untraced });
  return { known, blocked };
}

function readReport(cwd, label, args, audit = false) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, ...args, '--json'], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 180000
  });
  if (result.error) throw result.error;
  let data;
  try {
    data = JSON.parse(result.stdout);
  } catch (cause) {
    throw new Error(`${label} 无有效 JSON 报告 ${result.stderr}`, { cause });
  }
  save(label, data);
  if (
    data.error ||
    (result.status !== 0 &&
      !(audit && result.status === 1 && data.metadata?.vulnerabilities?.total > 0))
  ) {
    throw new Error(`${label} 失败 ${data.error?.summary || result.stderr || result.status}`);
  }
  return data;
}

function verify(cwd, label, { treeOnly = false } = {}) {
  readReport(cwd, label + '-tree', ['ls', '--all']);
  if (treeOnly) return;
  const lock = JSON.parse(fs.readFileSync(path.join(cwd, 'package-lock.json'), 'utf8'));
  const report = readReport(cwd, label + '-audit', ['audit', '--fetch-retries=2'], true);
  const outcome = evaluateAudit(report, lock);
  save(label + '-policy', outcome);
  console.log(label, report.metadata.vulnerabilities);
  for (const item of outcome.known)
    console.warn(`已知 high: ${item.name}@${item.versions.join(',')} ${item.url}`);
  if (outcome.blocked.length)
    throw new Error('存在未处理的高危或严重告警 ' + JSON.stringify(outcome.blocked));
}

if (require.main === module)
  verify(path.resolve(__dirname, '..'), 'root', { treeOnly: process.argv.includes('--tree-only') });
module.exports = { save, evaluateAudit, verify };
