const { evaluateAudit } = require('../scripts/verify-dependencies');
const test = require('node:test');
const assert = require('node:assert/strict');

test('只允许已列明的高危公告和准确版本，严重、新增、缺少版本或损坏的报告都会失败', () => {
  const via = { url: 'https://github.com/advisories/GHSA-wp8c-jm64-5g84', severity: 'high' };
  const lock = { packages: { 'node_modules/parse5': { version: '7.3.0' } } };
  const report = {
    auditReportVersion: 2,
    metadata: { vulnerabilities: { high: 2, critical: 0 } },
    vulnerabilities: {
      parse5: { via: [via], nodes: ['node_modules/parse5'] },
      'html-loader': { via: ['parse5'] }
    }
  };
  assert.deepEqual(evaluateAudit(report, lock).blocked, []);
  assert.equal(evaluateAudit(report, lock).known.length, 1);
  assert.ok(evaluateAudit(report, { packages: {} }).blocked.length);
  report.vulnerabilities.other = { severity: 'high', via: ['unknown'] };
  assert.ok(evaluateAudit(report, lock).blocked.length);
  delete report.vulnerabilities.other;
  via.severity = 'critical';
  assert.ok(evaluateAudit(report, lock).blocked.length);
  via.severity = 'high';
  via.url = 'https://github.com/advisories/GHSA-new';
  assert.ok(evaluateAudit(report, lock).blocked.length);
  assert.throws(() => evaluateAudit({ error: {} }, lock), /无法读取/);
});
