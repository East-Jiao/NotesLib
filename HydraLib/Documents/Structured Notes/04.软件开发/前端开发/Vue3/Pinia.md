# 简介

Pinia 是 Vue3 官方推荐的状态管理库（替代 Vuex），核心特点：
- 没有 mutation，只有 state / getters / actions（action 支持同步与异步）
- 完整的 TypeScript 类型推导
- 模块化：每个 store 独立，天然支持代码分割
- 支持 SSR、DevTools 调试

```bash
npm install pinia
```

# 注册

```JavaScript
// main.js
import { createPinia } from 'pinia'
app.use(createPinia())
```

# 定义 store

```JavaScript
// stores/counter.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// Setup 写法（推荐，与 <script setup> 一致）
export const useCounterStore = defineStore('counter', () => {
	// state：ref
	const count = ref(0)
	const list = ref([])
	// getter：computed
	const double = computed(() => count.value * 2)
	// action：函数（可直接 async）
	function increment() { count.value++ }
	async function fetchList() {
		list.value = await api.getList()
	}
	return { count, list, double, increment, fetchList }   // 必须全部返回
})
```

```JavaScript
// Options 写法（类 Vuex）
export const useCounterStore = defineStore('counter', {
	state: () => ({ count: 0 }),
	getters: { double: (state) => state.count * 2 },
	actions: {
		increment() { this.count++ },
		async fetchList() { this.list = await api.getList() },
	},
})
```
- 第一个参数是 store 的唯一 **id**（DevTools 调试标识）
- 命名习惯：`use` + 名称 + `Store`

# 使用 store

```Vue
<script setup>
import { storeToRefs } from 'pinia'
import { useCounterStore } from '@/stores/counter'

const store = useCounterStore()

// 直接读写 state（响应式）
store.count++
store.$patch({ count: 100 })    // 批量修改
store.$reset()                  // 重置为初始值（Options 写法自带；Setup 写法需自行实现）

// ❌ 直接解构丢失响应式：const { count } = store
// ✅ 用 storeToRefs 解构响应式部分（state / getter）
const { count, double } = storeToRefs(store)

// action 是函数，解构不会丢失，直接用
const { increment } = store
</script>
<template>
	<p>{{ count }} / {{ double }}</p>
	<button @click="store.increment()">+1</button>
</template>
```

# store 之间互相调用

```JavaScript
export const useCartStore = defineStore('cart', () => {
	const userStore = useUserStore()   // 在 action / getter 中调用其他 store
	function checkout() {
		if (!userStore.isLogin) return
	}
	return { checkout }
})
```

# 组件外使用（路由守卫等）

pinia 实例安装后（main.js 中 `app.use(pinia)` 之后、路由守卫内）即可使用：
```JavaScript
const userStore = useUserStore(pinia)   // SSR 或组件外需传入 pinia 实例
```

# 持久化

官方生态插件 `pinia-plugin-persistedstate`：
```bash
npm i pinia-plugin-persistedstate
```
```JavaScript
// main.js
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)
```
```JavaScript
// store 开启（默认存 localStorage）
export const useUserStore = defineStore('user', {
	state: () => ({ token: '', info: null }),
	persist: {
		key: 'user',
		paths: ['token'],          // 只持久化 token
		storage: localStorage,
	},
})
```

# Pinia vs Vuex

| 对比 | Pinia | Vuex 4 |
|---|---|---|
| mutation | 无 | 必须经过 |
| 模块化 | 多 store 天然分层 | modules + 命名空间 |
| TS 支持 | 完整 | 较弱 |
| 体积 | ~1KB | 更大 |

# 注意事项

- ❌ 直接解构 store（丢响应式），state/getter 用 storeToRefs
- ❌ Setup 写法调用 `$reset()`（不支持）
- ❌ setup 写法忘记 return 某个状态（模板拿不到）
- ✅ 用户信息、token、字典等跨页面共享的数据才放 store；组件私有状态留在组件内
