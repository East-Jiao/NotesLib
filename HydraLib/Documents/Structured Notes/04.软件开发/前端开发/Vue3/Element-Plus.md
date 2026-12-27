# 简介

Element Plus 是基于 Vue 3 + TypeScript 的桌面端组件库（Element UI 的 Vue3 版本），提供 70+ 高质量组件。

```bash
npm install element-plus
```

# 引入方式

### 完整引入（简单，体积大）
```JavaScript
// main.js
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'   // 中文语言包

app.use(ElementPlus, { locale: zhCn, size: 'default', zIndex: 3000 })
```

### 按需自动引入（推荐，体积小、免手动 import）
```bash
npm install -D unplugin-vue-components unplugin-auto-import
```
```JavaScript
// vite.config.js
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

export default {
	plugins: [
		AutoImport({ resolvers: [ElementPlusResolver()] }),   // API 自动导入（ElMessage 等）
		Components({ resolvers: [ElementPlusResolver()] }),   // 组件自动导入
	]
}
```
配置后模板直接写 `<el-button>`、脚本直接用 `ElMessage`，无需 import（样式自动按需加载）。

# 常用组件速查

| 分类 | 组件 |
|---|---|
| 布局 | `el-row`/`el-col`（24 栅格）、`el-container`/`el-aside`/`el-header`/`el-main`、`el-space` |
| 基础 | `el-button`、`el-icon`、`el-link` |
| 表单 | `el-form`、`el-input`、`el-select`、`el-radio`、`el-checkbox`、`el-switch`、`el-date-picker`、`el-upload`、`el-input-number` |
| 数据 | `el-table`、`el-pagination`、`el-tag`、`el-badge`、`el-avatar`、`el-descriptions` |
| 反馈 | `el-dialog`、`el-drawer`、`el-message`、`el-message-box`、`el-notification`、`el-popconfirm` |
| 导航 | `el-menu`、`el-tabs`、`el-breadcrumb`、`el-dropdown`、`el-steps` |

# 高频组件用法

### Table 表格 + 分页
```Vue
<el-table :data="list" border stripe>
	<el-table-column type="index" label="序号" width="60" />
	<el-table-column prop="name" label="姓名" min-width="120" />
	<el-table-column prop="status" label="状态">
		<!-- 作用域插槽自定义列内容 -->
		<template #default="{ row }">
			<el-tag :type="row.status ? 'success' : 'danger'">
				{{ row.status ? '启用' : '禁用' }}
			</el-tag>
		</template>
	</el-table-column>
	<el-table-column label="操作" fixed="right" width="150">
		<template #default="{ row, $index }">
			<el-button link type="primary" @click="edit(row)">编辑</el-button>
			<el-button link type="danger" @click="del($index)">删除</el-button>
		</template>
	</el-table-column>
</el-table>

<el-pagination
	v-model:current-page="page"
	v-model:page-size="size"
	:total="total"
	:page-sizes="[10, 20, 50]"
	layout="total, sizes, prev, pager, next, jumper"
	@current-change="fetchList"
	@size-change="fetchList"
/>
```

### Form 表单校验
```Vue
<el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
	<el-form-item label="用户名" prop="username">   <!-- prop 必须与字段名一致 -->
		<el-input v-model="form.username" />
	</el-form-item>
	<el-form-item label="年龄" prop="age">
		<el-input-number v-model="form.age" :min="1" />
	</el-form-item>
</el-form>

<script setup>
const formRef = ref()
const form = reactive({ username: '', age: 18 })
const rules = {
	username: [
		{ required: true, message: '请输入用户名', trigger: 'blur' },
		{ min: 3, max: 10, message: '长度 3-10 个字符', trigger: 'blur' },
	],
	age: [{ type: 'number', required: true, message: '请输入年龄', trigger: 'change' }],
}

async function submit() {
	await formRef.value.validate()     // 校验不通过会 reject，自动中断
	// 通过后提交
}
function reset() { formRef.value.resetFields() }
</script>
```

### Dialog 对话框
```Vue
<el-dialog v-model="visible" title="编辑" width="500px" destroy-on-close>
	<el-form>...</el-form>
	<template #footer>
		<el-button @click="visible = false">取消</el-button>
		<el-button type="primary" @click="save">确定</el-button>
	</template>
</el-dialog>
```

### Message 轻提示（函数式调用）
```JavaScript
import { ElMessage, ElMessageBox } from 'element-plus'
ElMessage.success('保存成功')
ElMessage.error({ message: '失败', duration: 3000 })
await ElMessageBox.confirm('确定删除？', '提示', { type: 'warning' })
```

# 主题定制

通过 CSS 变量覆盖默认主题：
```CSS
:root {
	--el-color-primary: #409eff;
	--el-color-primary-light-3: #79bbff;
	--el-border-radius-base: 4px;
}
```
深度定制可用 SCSS 变量（`@forward 'element-plus/theme-chalk/src/common/var.scss' with (...)`）。

# 注意事项

- ❌ 手动按需引入时 Message/MessageBox 等函数式组件样式丢失（auto-import 的 resolver 已处理；手动需单独引样式）
- ❌ el-form-item 漏写 prop，导致该项校验不生效
- ❌ el-table-column 自定义内容不用作用域插槽硬拼字符串
- ✅ 列多的表格用 `min-width` 而非固定 `width`，让表格自适应
- ✅ Dialog 内表单重置：`destroy-on-close`，或打开时 `nextTick` 后 `resetFields()`
