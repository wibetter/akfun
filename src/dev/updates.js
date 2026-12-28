// closeHotReload 是旧版 hot 的反向选项。整页刷新可单独使用，也可作为 HMR 的回退。
module.exports = function updates(options) {
  const watch = options.watch !== false;
  const hot = watch && (options.hot ?? !options.closeHotReload);
  const liveReload = watch && (options.liveReload ?? hot);
  return { watch, hot, liveReload };
};
