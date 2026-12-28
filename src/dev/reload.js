require('eventsource-polyfill');

// 只订阅编译状态，无需 HMR 运行时。初次连接和断线重连时忽略相同的版本。
const stream = new window.EventSource('/__akfun_reload');
let previous;
stream.onmessage = ({ data }) => {
  if (!data.startsWith('{')) return; // 中间件心跳
  const { action, hash, errors } = JSON.parse(data);
  if (!['sync', 'built'].includes(action) || !hash || errors?.length) return;
  if (previous && previous !== hash) {
    stream.close();
    window.location.reload();
  }
  previous = hash;
};
