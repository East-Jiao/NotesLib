# 默认插槽

让父组件向子组件指定位置插入内容（内容分发）：
```Vue
<!-- 子组件 Card.vue -->
<template>
	<div class="card">
		<slot>后备内容：父组件没传内容时显示</slot>
	</div>
</template>

<!-- 父组件 -->
<Card><p>插入的内容</p></Card>
```

# 具名插槽

一个组件中有多个插槽出口时用 name 区分：
```Vue
<!-- 子组件 -->
<template>
	<header><slot name="header"></slot></header>
	<main><slot></slot></main>            <!-- 默认插槽隐式 name="default" -->
	<footer><slot name="footer"></slot></footer>
</template>

<!-- 父组件：v-slot:name 缩写 #name，必须写在 template 上 -->
<Card>
	<template #header><h1>标题</h1></template>
	<template #footer><p>底部</p></template>
	<p>默认内容</p>
</Card>
```

# 作用域插槽

子组件内部数据传给**插槽内容**使用（数据在子组件，展示结构由父组件决定）：
```Vue
<!-- 子组件：通过属性把数据传出去 -->
<template>
	<ul>
		<li v-for="(item, index) in items" :key="item.id">
			<slot :item="item" :index="index">{{ item.name }}</slot>
		</li>
	</ul>
</template>

<!-- 父组件：接收 slot props -->
<MyList :items="list">
	<template #default="{ item, index }">
		<span>{{ index + 1 }}. {{ item.name }}</span>
	</template>
</MyList>
```

**典型场景**：列表组件（如 Element-Plus 的 `el-table-column` 的 `#default="scope"`）、弹窗内容自定义。数据只能从子组件内部拿到时，作用域插槽是标准途径。

# 动态插槽名
```Vue
<template #[dynamicSlotName]>...</template>
```

# 注意事项

- ❌ v-slot 用在非 template 标签上
- ❌ 具名插槽内容忘记包 template，导致内容落到默认插槽
- ✅ 后备内容属于子组件作用域，访问不到父组件的数据
