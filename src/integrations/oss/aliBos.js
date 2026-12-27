const { Storage, releaseClient } = require('./storage');

class aliBOS extends Storage {
  constructor(endpoint, bucket, accessKeyId, accessKeySecret, options = {}) {
    super(endpoint, bucket);
    const credentials = { accessKeyId, accessKeySecret };
    if (options.client) {
      this.attach(options.client, credentials, options.closeClient ? releaseClient : undefined);
      return;
    }
    // SDK 默认共享连接池。为本实例建立独立连接池，关闭时不影响其他项目。
    const Client = require('ali-oss');
    const agent = new (require('node:http').Agent)({ keepAlive: true });
    const httpsAgent = new (require('node:https').Agent)({ keepAlive: true });
    const release = () => {
      agent.destroy();
      httpsAgent.destroy();
    };
    try {
      const client = new Client({ endpoint, bucket, ...credentials, agent, httpsAgent });
      this.attach(client, credentials, release);
    } catch (error) {
      release();
      throw error;
    }
  }
  head(key) {
    return this.client.head(key);
  }
  async read(key) {
    const result = await this.client.get(key);
    return {
      headers: result.res?.headers,
      body: result.content,
      url: result.res?.requestUrls?.[0] || this.getPublicResourceUrl(key)
    };
  }
  put(key, file) {
    return this.client.put(key, file);
  }
}
module.exports = aliBOS;
