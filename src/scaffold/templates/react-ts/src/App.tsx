import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  return (
    <main>
      <p className="label">AKFun / React + TypeScript</p>
      <h1>开始构建你的应用</h1>
      <p>
        编辑 <code>src/App.tsx</code>，保存后查看变化。
      </p>
      <button onClick={() => setCount((value) => value + 1)}>点击次数 {count}</button>
    </main>
  );
}
