#!/usr/bin/env node
try {
  require('../src/shared/check-versions')();
  require('../src/cli');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
