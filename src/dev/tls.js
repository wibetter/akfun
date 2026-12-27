const fs = require('node:fs');
const { isIP } = require('node:net');
const { resolve } = require('../core/context');

function read(value) {
  if (Buffer.isBuffer(value) || value.startsWith('-----BEGIN ')) return value;
  return fs.readFileSync(resolve(value));
}

module.exports = async function credentials(options, host) {
  if (options.https !== true) {
    const { key, cert, ca, passphrase } = options.https;
    return { key: read(key), cert: read(cert), ca: ca && read(ca), passphrase };
  }

  // 每次启动只在内存生成开发证书。不会修改系统信任设置或向项目写入私钥。
  const names = new Set(['localhost', '127.0.0.1', '::1', host]);
  const altNames = [...names].map((value) =>
    isIP(value) ? { type: 7, ip: value } : { type: 2, value }
  );
  const pair = await require('selfsigned').generate([{ name: 'commonName', value: 'localhost' }], {
    keySize: 2048,
    algorithm: 'sha256',
    notAfterDate: new Date(Date.now() + 7 * 86400000),
    extensions: [
      { name: 'basicConstraints', cA: false },
      { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames }
    ]
  });
  return { key: pair.private, cert: pair.cert };
};
