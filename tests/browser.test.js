const test = require('node:test');
const assert = require('node:assert/strict');
const { getEventListeners } = require('node:events');
const browser = require('../browser');

function fixture(t) {
  const nodes = [];
  const parent = {
    appendChild(node) {
      node.parentNode = parent;
      nodes.push(node);
    },
    removeChild(node) {
      nodes.splice(nodes.indexOf(node), 1);
      node.parentNode = null;
    }
  };
  const doc = {
    baseURI: 'https://example.test/site/page.html',
    head: parent,
    body: parent,
    getElementsByTagName(tag) {
      return nodes.filter((n) => n.tag === tag);
    },
    createElement(tag) {
      const element = new EventTarget();
      const attrs = new Map();
      element.tag = tag;
      element.getAttribute = (name) => attrs.get(name);
      element.setAttribute = (name, value) => attrs.set(name, value);
      return element;
    }
  };
  global.document = doc;
  t.after(() => {
    delete global.document;
  });
  return { nodes, doc };
}
function dispatch(node, event) {
  node.dispatchEvent(new Event(event));
  assert.equal(getEventListeners(node, 'load').length, 0);
  assert.equal(getEventListeners(node, 'error').length, 0);
}

test('独立浏览器入口在无 DOM 环境可以导入，调用返回失败状态', async () => {
  assert.equal(await browser.loadRemoteJsPromise('invalid.js'), false);
  assert.equal(await browser.loadRemoteCSSPromise('invalid.css'), false);
  assert.ok(
    !Object.keys(require.cache).some(
      (name) => name.includes('/src/api/') || name.includes('/src/cli/')
    )
  );
});

test('相对地址和绝对地址合并，成功后清理两种监听，回调异常互不影响', async (t) => {
  const { nodes } = fixture(t);
  const reported = [];
  const previous = global.reportError;
  global.reportError = (error) => reported.push(error);
  t.after(() => {
    if (previous) global.reportError = previous;
    else delete global.reportError;
  });
  const path = "./one'file.js?v=1";
  browser.loadRemoteJs(path, () => {
    throw new Error('handler');
  });
  const a = browser.loadRemoteJsPromise(path),
    b = browser.loadRemoteJsPromise("https://example.test/site/one'file.js?v=1");
  assert.equal(nodes.length, 1);
  assert.equal(getEventListeners(nodes[0], 'load').length, 1);
  dispatch(nodes[0], 'load');
  assert.deepEqual(await Promise.all([a, b]), [true, true]);
  assert.equal(reported.length, 1);
  assert.equal(nodes[0].getAttribute('script-load-status'), 'true');
  assert.equal(await browser.loadRemoteJsPromise(path), true);
  assert.equal(nodes.length, 1);
});

test('脚本和样式失败、超时可以重试，同 URL 的 JS 和 CSS 独立管理', async (t) => {
  const { nodes } = fixture(t);
  for (const load of [browser.loadRemoteJsPromise, browser.loadRemoteCSSPromise]) {
    const pending = load('file');
    const duplicate = load('file');
    const node = nodes.at(-1);
    dispatch(node, 'error');
    assert.deepEqual(await Promise.all([pending, duplicate]), [false, false]);
    assert.equal(nodes.includes(node), false);
    assert.equal(await load('file', { timeout: 15 }), false);
    const retry = load('file');
    const next = nodes.at(-1);
    assert.notEqual(next, node);
    dispatch(next, 'load');
    assert.ok(await retry);
  }
  assert.equal(nodes.length, 2);
  nodes[1].disabled = true;
  assert.equal(await browser.loadRemoteCSSPromise('file'), true);
  assert.equal(nodes[1].disabled, false);
});

test('外部脚本不重复插入，失败后不再等待旧节点，保留原调用方节点', async (t) => {
  const { nodes, doc } = fixture(t);
  const external = doc.createElement('script');
  external.src = 'https://example.test/site/external.js';
  doc.body.appendChild(external);
  const original = browser.loadRemoteJsPromise('./external.js');
  assert.equal(nodes.length, 1);
  dispatch(external, 'error');
  assert.equal(await original, false);
  const retry = browser.loadRemoteJsPromise('./external.js');
  assert.equal(nodes.length, 2);
  dispatch(nodes[1], 'load');
  assert.ok(await retry);
});
