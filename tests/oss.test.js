const test = require('node:test');
const assert = require('node:assert/strict');
const Ali = require('../oss/ali');
const Baidu = require('../oss/baidu');

function fixture(Storage, closeClient = true) {
  const files = new Map();
  const client = {
    count: 0,
    async head(key) {
      if (this.error) throw this.error;
      if (!files.has(key)) throw { status: 404, code: 'NoSuchKey' };
    },
    async get(key) {
      await this.head(key);
      return { res: { headers: { size: 3 } }, content: files.get(key) };
    },
    async put(key, file) {
      files.set(key, file);
      return 'uploaded';
    },
    getObjectMetadata(bucket, key) {
      assert.equal(bucket, 'assets');
      return this.head(key);
    },
    async getObject(bucket, key) {
      await this.getObjectMetadata(bucket, key);
      return { http_headers: { size: 3 }, body: files.get(key) };
    },
    putObjectFromFile(bucket, key, file) {
      assert.equal(bucket, 'assets');
      return this.put(key, file);
    },
    async close() {
      this.count++;
    }
  };
  const storage = new Storage('example.test:1000', 'assets', 'fake-user', 'fake-secret', {
    client,
    closeClient
  });
  return { storage, client, files };
}

for (const Storage of [Ali, Baidu]) {
  test(Storage.name + ' 上传、存在性查询、读取与公开 URL 使用同一对象键', async () => {
    const { storage, files } = fixture(Storage);
    assert.equal(await storage.exists('asset.js'), false);
    assert.equal(await storage.get('asset.js'), undefined);
    assert.equal(await storage.upload('//a b/asset.js?v=1', 'src'), 'uploaded');
    assert.ok(files.has('a b/asset.js'));
    assert.equal(await storage.exists('/a b/asset.js?v=2'), true);
    const result = await storage.get('a b/asset.js');
    assert.equal(result.body, 'src');
    assert.equal(result.headers.size, 3);
    assert.equal(result.url, 'https://assets.example.test:1000/a%20b/asset.js');
    assert.equal(storage.getPublicResourceUrl('/a b/asset.js?token=x'), result.url);
    assert.doesNotMatch(JSON.stringify(storage), /fake-secret|fake-user/);
    await assert.rejects(storage.upload('/', 'test'), /对象键/);
    await storage.close();
  });
  test(Storage.name + ' 仅明确不存在返回空值，网络、鉴权、存储桶错误可捕获', async () => {
    const { storage, client } = fixture(Storage);
    for (const error of [
      { code: 'NoSuchKey' },
      { status_code: 404 },
      { statusCode: 404 },
      { code: 'NotFound', status: 404 }
    ]) {
      client.error = error;
      assert.equal(await storage.exists('asset'), false);
      assert.equal(await storage.get('asset'), undefined);
    }
    for (const error of [
      { code: 'AccessDenied', status: 403 },
      { code: 'NotFound', status: 403 },
      { status: 404, code: 'NoSuchBucket' },
      { code: 'ETIMEDOUT' },
      { status_code: 503 },
      new Error('transport')
    ]) {
      client.error = error;
      await assert.rejects(storage.exists('asset'), (caught) => caught === error);
      await assert.rejects(storage.get('asset'), (caught) => caught === error);
    }
    await storage.close();
  });
  test(Storage.name + ' 关闭等待在途调用，只释放自有客户端且可重复关闭', async () => {
    const { storage, client } = fixture(Storage);
    let release;
    const wait = new Promise((resolve) => {
      release = resolve;
    });
    client.put = () => wait;
    const upload = storage.upload('asset', 'test');
    const close = storage.close();
    assert.equal(storage.close(), close);
    await assert.rejects(storage.exists('new'), /关闭/);
    assert.equal(client.count, 0);
    release('done');
    assert.equal(await upload, 'done');
    await close;
    assert.equal(client.count, 1);
    const shared = fixture(Storage, false);
    await shared.storage.close();
    assert.equal(shared.client.count, 0);
  });
}

test('根入口保留原构造器，无需加载任何 SDK 即可使用注入客户端', () => {
  assert.equal(require('..').aliBOS, Ali);
  assert.equal(require('..').baiduBOS, Baidu);
  for (const dep of ['ali-oss', '@baiducloud/sdk', 'webpack', 'rollup'])
    assert.equal(require.cache[require.resolve(dep)], undefined);
});
