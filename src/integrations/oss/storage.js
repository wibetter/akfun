const missingCodes = new Set(['NoSuchKey', 'NoSuchObject', 'ObjectNotFound', 'NotFound']);
function notFound(error) {
  const status =
    error?.status ?? error?.statusCode ?? error?.status_code ?? error?.response?.status;
  if (status != null && Number(status) !== 404) return false;
  return error?.code ? missingCodes.has(error.code) : Number(status) === 404;
}

class Storage {
  #pending = new Set();
  #closing;
  #release;
  #credentials;
  constructor(endpoint, bucket) {
    this.endpoint = endpoint;
    this.bucket = bucket;
  }

  attach(client, fields, release) {
    for (const [name, value] of Object.entries({ ...fields, client })) {
      Object.defineProperty(this, name, { value, writable: true, enumerable: false });
    }
    this.#release = release;
    this.#credentials = Object.keys(fields);
  }

  normalizeKey(key) {
    if (typeof key !== 'string') throw new TypeError('对象键必须为字符串');
    const normalized = key.replace(/^\/+/, '').split('?', 1)[0];
    if (!normalized) throw new TypeError('对象键不能为空');
    return normalized;
  }

  getPublicResourceUrl(key) {
    const endpoint = String(this.endpoint);
    const url = new URL(
      endpoint.includes('://') ? endpoint : 'https://' + endpoint.replace(/^\/+/, '')
    );
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('无效的存储 endpoint');
    const host = url.host.startsWith(this.bucket + '.') ? url.host : this.bucket + '.' + url.host;
    const path = this.normalizeKey(key).split('/').map(encodeURIComponent).join('/');
    return url.protocol + '//' + host + '/' + path;
  }

  async request(key, operation) {
    if (this.#closing) throw new Error('云存储客户端已关闭');
    const normalized = this.normalizeKey(key);
    const task = Promise.resolve().then(() => operation(normalized));
    this.#pending.add(task);
    try {
      return await task;
    } finally {
      this.#pending.delete(task);
    }
  }

  async exists(key) {
    try {
      await this.request(key, (name) => this.head(name));
      return true;
    } catch (error) {
      if (notFound(error)) return false;
      throw error;
    }
  }
  async get(key) {
    try {
      return await this.request(key, (name) => this.read(name));
    } catch (error) {
      if (notFound(error)) return undefined;
      throw error;
    }
  }
  upload(key, file) {
    return this.request(key, (name) => this.put(name, file));
  }
  close() {
    return (this.#closing ??= (async () => {
      await Promise.allSettled([...this.#pending]);
      try {
        await this.#release?.(this.client);
      } finally {
        this.#release = undefined;
        this.client = undefined;
        for (const name of this.#credentials) this[name] = undefined;
      }
    })());
  }
}

function releaseClient(client) {
  if (typeof client.close === 'function') return client.close();
  return client.destroy?.();
}
module.exports = { Storage, releaseClient };
