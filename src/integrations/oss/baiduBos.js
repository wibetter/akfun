const { Storage, releaseClient } = require('./storage');

class baiduBOS extends Storage {
  constructor(endpoint, bucket, ak, sk, options = {}) {
    super(endpoint, bucket);
    const client =
      options.client ||
      new (require('@baiducloud/sdk').BosClient)({ endpoint, credentials: { ak, sk } });
    this.attach(
      client,
      { ak, sk },
      !options.client || options.closeClient ? releaseClient : undefined
    );
  }
  head(key) {
    return this.client.getObjectMetadata(this.bucket, key);
  }
  async read(key) {
    const result = await this.client.getObject(this.bucket, key);
    return { headers: result.http_headers, body: result.body, url: this.getPublicResourceUrl(key) };
  }
  put(key, file) {
    return this.client.putObjectFromFile(this.bucket, key, file);
  }
}
module.exports = baiduBOS;
