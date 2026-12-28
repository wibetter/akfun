const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { resolve } = require('../context');

function contains(parent, child) {
  const relative = path.relative(parent, child);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

function realPath(file) {
  if (fs.existsSync(file)) return fs.realpathSync(file);
  const parent = path.dirname(file);
  if (parent === file) throw new Error(`找不到输出路径所在的目录 ${file}`);
  return path.join(realPath(parent), path.basename(file));
}

function digest(file) {
  const hash = createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const chunk = Buffer.allocUnsafe(64 * 1024);
    let count;
    while ((count = fs.readSync(fd, chunk, 0, chunk.length, null)))
      hash.update(chunk.subarray(0, count));
    return hash.digest('hex');
  } finally {
    fs.closeSync(fd);
  }
}

function shouldKeep(clean, relative) {
  if (!clean || clean.dry) return true;
  const keep = clean.keep;
  if (typeof keep === 'function') return keep(relative);
  if (typeof keep === 'string') return relative.startsWith(keep);
  if (keep instanceof RegExp) return new RegExp(keep).test(relative);
  return false;
}

// 各编译器可并行准备产物，只有最终写入阶段需要互斥。锁和清单位于项目缓存，不污染 dist。
class Outputs {
  constructor(target) {
    this.target = target;
    this.directory = resolve('node_modules/.cache/akfun');
    this.lock = path.join(this.directory, 'writing');
    this.manifest = path.join(this.directory, 'outputs.json');
    this.before = new Map();
    this.current = new Map();
    this.clean = new Map();
  }

  async acquire() {
    fs.mkdirSync(this.directory, { recursive: true });
    const deadline = Date.now() + 90000;
    while (true) {
      try {
        fs.mkdirSync(this.lock);
        break;
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        if (Date.now() >= deadline)
          throw new Error(`等待产物写入超时，请检查其他构建和备份目录 ${this.lock}`);
        await delay(30);
      }
    }
    this.locked = true;
    const previous = fs.existsSync(this.manifest)
      ? JSON.parse(fs.readFileSync(this.manifest, 'utf8'))
      : [];
    this.previous = new Map(previous.map((record) => [record.file, record]));
  }

  backup(file) {
    if (this.before.has(file)) return;
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (stat && !stat.isFile()) throw new Error(`输出位置并非普通文件 ${file}`);
    const copy = stat ? path.join(this.lock, String(this.before.size)) : null;
    if (copy) {
      fs.copyFileSync(file, copy, fs.constants.COPYFILE_FICLONE);
      fs.writeFileSync(
        path.join(this.lock, 'backups.jsonl'),
        JSON.stringify([file, path.basename(copy)]) + '\n',
        { flag: 'a' }
      );
    }
    this.before.set(file, copy);
  }

  async prepare(directory, names, clean = false, target = this.target) {
    await (this.ready ??= this.acquire());
    const root = realPath(directory);
    if (!this.clean.has(target)) this.clean.set(target, new Map());
    this.clean.get(target).set(root, clean);
    for (const name of names) {
      const file = path.resolve(root, name);
      if (
        !contains(root, file) ||
        file === root ||
        realPath(path.dirname(file)) !== path.dirname(file) ||
        contains(this.directory, file)
      ) {
        throw new Error(`产物超出输出目录或路径含有符号链接 ${file}`);
      }
      const owner = this.current.get(file) || this.previous.get(file);
      if (owner && owner.target !== target && fs.existsSync(file)) {
        throw new Error(
          `${target} 的产物与 ${owner.target} 冲突，请为目标指定不同的文件名或目录 ${file}`
        );
      }
      this.backup(file);
      this.current.set(file, { file, root, target });
    }
  }

  commit() {
    if (!this.locked) return;
    for (const { file, root, target, hash } of this.previous.values()) {
      if (this.current.has(file)) continue;
      if (!fs.existsSync(file)) {
        this.previous.delete(file);
        continue;
      }
      if (!this.clean.get(target)?.has(root) || !contains(root, file)) continue;
      const relative = path.relative(root, file).split(path.sep).join('/');
      if (shouldKeep(this.clean.get(target).get(root), relative)) continue;
      // 只回收本目标上次写入、内容未被用户改动的文件。
      if (realPath(file) === file && fs.lstatSync(file).isFile() && digest(file) === hash) {
        this.backup(file);
        fs.unlinkSync(file);
      }
      this.previous.delete(file);
    }
    for (const [file, record] of this.current) {
      this.previous.set(file, { ...record, hash: digest(file) });
    }
    const tmp = path.join(this.lock, 'outputs.json');
    fs.writeFileSync(tmp, JSON.stringify([...this.previous.values()]));
    fs.renameSync(tmp, this.manifest);
    this.committed = true;
  }

  close() {
    if (!this.locked) return;
    if (!this.committed) {
      const failures = [];
      for (const [file, copy] of this.before) {
        try {
          if (realPath(file) !== file) throw new Error(`回滚路径已变更 ${file}`);
          if (copy) {
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.copyFileSync(copy, file);
          } else if (fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) fs.unlinkSync(file);
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length)
        throw new AggregateError(failures, `恢复产物失败，保留备份 ${this.lock}`);
    }
    fs.rmSync(this.lock, { recursive: true, force: true });
    this.locked = false;
  }
}

module.exports = { Outputs, contains, realPath };
