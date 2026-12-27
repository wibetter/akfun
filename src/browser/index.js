// 同一页面按绝对 URL 合并并发请求。成功后由 DOM 自身记录状态，移除节点后可以重新加载。
const pending = new WeakMap();
const failed = new WeakSet();
function noop() {}

function notify(callback, success) {
  try {
    callback?.(success);
  } catch (error) {
    // 一个订阅者的异常不能中断其他订阅者。
    if (typeof globalThis.reportError === 'function') globalThis.reportError(error);
    else console.error(error);
  }
}

function load(tag, input, callback, options) {
  if (typeof document === 'undefined' || typeof input !== 'string' || !input.trim()) {
    notify(callback, false);
    return;
  }
  const doc = document;
  const script = tag === 'script';
  const attr = script ? 'src' : 'href';
  const status = script ? 'script-load-status' : 'data-akfun-loaded';
  let url;
  try {
    url = new URL(input, doc.baseURI).href;
  } catch {
    notify(callback, false);
    return;
  }
  const key = tag + ':' + url;
  if (!pending.has(doc)) pending.set(doc, new Map());
  const requests = pending.get(doc);
  if (requests.has(key)) {
    requests.get(key).push(callback);
    return;
  }

  const existing = Array.from(doc.getElementsByTagName(tag)).find(
    (el) => !failed.has(el) && (script || el.rel === 'stylesheet') && el[attr] === url
  );
  const node = existing || doc.createElement(tag);
  if (!script) node.disabled = false;
  if (
    existing &&
    (node.getAttribute(status) === 'true' ||
      (script ? ['loaded', 'complete'].includes(node.readyState) : node.sheet))
  ) {
    notify(callback, true);
    return;
  }
  const callbacks = [callback];
  requests.set(key, callbacks);
  let timer,
    done = false;
  const success = () => finish(true);
  const failure = () => finish(false);
  function finish(ok) {
    if (done) return;
    done = true;
    clearTimeout(timer);
    node.removeEventListener('load', success);
    node.removeEventListener('error', failure);
    requests.delete(key);
    if (ok) node.setAttribute(status, 'true');
    else {
      failed.add(node);
      // 外部节点归原调用方管理。这里只删除本次创建的失败节点。
      if (!existing) node.parentNode?.removeChild(node);
    }
    for (const fn of callbacks) notify(fn, ok);
  }
  try {
    node.addEventListener('load', success);
    node.addEventListener('error', failure);
    const timeout = options?.timeout;
    timer = setTimeout(failure, Number.isFinite(timeout) && timeout > 0 ? timeout : 30000);
    if (!existing) {
      if (!script) {
        node.rel = 'stylesheet';
        node.type = 'text/css';
      }
      node[attr] = url;
      const parent = script ? doc.body || doc.head : doc.head;
      (parent || doc.documentElement).appendChild(node);
    }
  } catch {
    failure();
  }
}

function loadRemoteJs(src, callback, options) {
  load('script', src, callback, options);
}
function loadRemoteCSS(href, callback, options) {
  load('link', href, callback, options);
}
function loadRemoteJsPromise(src, options) {
  return new Promise((resolve) => loadRemoteJs(src, resolve, options));
}
function loadRemoteCSSPromise(href, options) {
  return new Promise((resolve) => loadRemoteCSS(href, resolve, options));
}
module.exports = { noop, loadRemoteJs, loadRemoteJsPromise, loadRemoteCSS, loadRemoteCSSPromise };
