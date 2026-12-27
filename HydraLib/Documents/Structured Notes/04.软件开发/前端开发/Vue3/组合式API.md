# 为什么需要组合式 API

选项式 API（data/methods/computed）把同一个功能的代码拆散在各选项中；组合式 API 可以把**同一功能的逻辑聚合在一起**，并抽成可复用函数（composable），解决 mixins 的来源不明、命名冲突问题。

# `<script setup>`（推荐写法）

单文件组件的 `setup` 属性是编译期语法糖：
```Vue
<script setup>
import { ref, computed } from 'vue'
import MyChild from './MyChild.vue'

const count = ref(0)
const double = computed(() => count.value * 2)
function inc() { count.value++ }

// 顶层绑定的变量、函数、导入的组件，模板直接使用，无需 return
</script>

<template>
	<MyChild @click="inc" />
	<p>{{ count }} - {{ double }}</p>
</template>
```

优势：
- 更少样板代码（不需要 export default、return）
- 组件导入即用（无需注册 components）
- 更好的类型推导
- 顶层 await 支持（配合 Suspense）

# 编译宏（无需导入）

### defineProps（声明 props）
```Vue
<script setup>
const props = defineProps({
	title: String,
	count: { type: Number, default: 0 },
})
console.log(props.title)
</script>
```

### defineEmits（声明事件）
```Vue
<script setup>
const emit = defineEmits(['change', 'delete'])
function onClick() { emit('change', 1) }
</script>
```

### defineModel（组件 v-model，Vue 3.4+）
```Vue
<script setup>
const model = defineModel()
function update() { model.value = 'new' }   // 修改即自动 emit update:modelValue
</script>
<template><input v-model="model" /></template>
```

### defineExpose（暴露实例成员）
`<script setup>` 组件默认是"封闭"的，父组件通过模板 ref 拿不到内部成员，需要显式暴露：
```Vue
<script setup>
import { ref } from 'vue'
const list = ref([])
defineExpose({ list })
</script>
```

### 其他
- `useSlots()` / `useAttrs()`：访问插槽与透传属性
- `withDefaults(defineProps<{...}>(), { count: 0 })`：TS 类型 props 的默认值
- `defineOptions({ name: 'Xxx' })`：设置组件名（如给 KeepAlive 的 include 用，Vue 3.3+）

# 组合式 vs 选项式

| 对比 | 选项式 API | 组合式 API |
|---|---|---|
| 组织方式 | 按选项类型分类（data/methods/...） | 按功能逻辑聚合 |
| 逻辑复用 | mixins（来源不明、命名冲突） | composable 函数（清晰、类型友好） |
| this | 依赖 this | 无 this，闭包引用 |
| TS 支持 | 有限 | 完整类型推导 |
| 适用 | 简单组件、低代码场景 | 中大型项目、复杂组件（官方推荐） |

两者可在同一组件共存，但不推荐混用；`<script setup>` 中没有 this。

# 自定义组合式函数（composable）

命名 `useXxx`，封装**有状态的**可复用逻辑：
```JavaScript
// useMouse.js
import { ref, onMounted, onUnmounted } from 'vue'
export function useMouse() {
	const x = ref(0), y = ref(0)
	const update = (e) => { x.value = e.pageX; y.value = e.pageY }
	onMounted(() => window.addEventListener('mousemove', update))
	onUnmounted(() => window.removeEventListener('mousemove', update))
	return { x, y }   // 返回 ref，保持响应式
}
```
```Vue
<script setup>
import { useMouse } from './useMouse'
const { x, y } = useMouse()   // 多处调用互不影响，各自独立状态
</script>
```

与工具函数的区别：组合式函数内部使用了 Vue 的响应式 API 与生命周期；每次调用产生独立的状态副本。

# 注意事项

- ❌ 组合式函数返回 reactive 对象被解构（应返回 ref 或用 toRefs）
- ❌ 在 `<script setup>` 中使用 this（没有 this）
- ✅ 通用逻辑（useLocalStorage、useDebounceFn 等）优先找 VueUse 库，避免重复造轮子
