const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const sensitive =
  /password|passphrase|secret|token|authorization|cookie|credential|(?:api|access|private)[_-]?key|^key$/i;
const hidden = '[REDACTED]';
function clean(text) {
  if (/-----BEGIN [^-]*PRIVATE KEY-----/.test(text)) return hidden;
  return text
    .replace(/(https?:\/\/)[^/\s@]+@/gi, '$1[REDACTED]@')
    .replace(/([?&](?:token|access_token|key|signature|password)=)[^&#\s]+/gi, '$1[REDACTED]');
}

// 仅检查可枚举数据属性，不调用用户对象的 getter 或 toJSON。只标注真正的循环引用。
function snapshot(input) {
  const active = new Map();
  function visit(value, key, at) {
    if (sensitive.test(key)) return hidden;
    if (typeof value === 'function') return '[Function ' + (value.name || 'anonymous') + ']';
    if (typeof value === 'bigint') return String(value) + 'n';
    if (typeof value === 'string') return clean(value);
    if (typeof value === 'symbol') return String(value);
    if (typeof value === 'undefined') return '[undefined]';
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
    if (value === null || typeof value !== 'object') return value;
    if (value instanceof RegExp) return value.toString();
    if (value instanceof Date)
      return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
    if (ArrayBuffer.isView(value)) return '[Binary ' + value.byteLength + ' bytes]';
    if (active.has(value)) return '[Circular ' + active.get(value) + ']';
    active.set(value, at);
    try {
      if (value instanceof Set) return visit([...value], key, at);
      if (value instanceof Map) return visit([...value.entries()], key, at);
      const array = Array.isArray(value);
      const out = array ? [] : Object.create(null);
      const proto = Object.getPrototypeOf(value);
      const ctor = proto && Object.getOwnPropertyDescriptor(proto, 'constructor')?.value;
      if (!array && ctor && ctor !== Object) out.$type = ctor.name;
      const descriptors = Object.getOwnPropertyDescriptors(value);
      // 兼容参数替换表和 Map 里的键值对。
      const pair =
        array &&
        value.length === 2 &&
        typeof descriptors[0]?.value === 'string' &&
        sensitive.test(descriptors[0].value);
      for (const [name, desc] of Object.entries(descriptors)) {
        if (!desc.enumerable) continue;
        if (pair && name === '1') out[name] = hidden;
        else if (!Object.hasOwn(desc, 'value')) out[name] = '[Accessor]';
        else out[name] = visit(desc.value, name, at + '.' + name);
      }
      return out;
    } finally {
      active.delete(value);
    }
  }
  return visit(input, '', '$');
}

function writeSnapshot(filename, data) {
  const content = JSON.stringify(snapshot(data), null, 2) + '\n';
  const directory = path.dirname(filename);
  fs.mkdirSync(directory, { recursive: true });
  const destination = fs.lstatSync(filename, { throwIfNoEntry: false });
  if (destination && !destination.isFile())
    throw new Error(`配置快照目标必须为普通文件 ${filename}`);
  const temp = path.join(directory, '.akfun-' + randomUUID() + '.tmp');
  try {
    fs.writeFileSync(temp, content, { flag: 'wx', mode: 0o600 });
    fs.renameSync(temp, filename);
  } finally {
    fs.rmSync(temp, { force: true });
  }
  return filename;
}
module.exports = { snapshot, writeSnapshot };
