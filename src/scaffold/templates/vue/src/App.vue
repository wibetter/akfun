<script setup>
import { ref } from 'vue';

const count = ref(0);
</script>

<template>
  <main>
    <p class="label">AKFun / Vue 3</p>
    <h1>开始构建你的应用</h1>
    <p>编辑 <code>src/App.vue</code>，保存后查看变化。</p>
    <button @click="count++">点击次数 {{ count }}</button>
  </main>
</template>
