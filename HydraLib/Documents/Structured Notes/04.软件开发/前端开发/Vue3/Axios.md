# 简介

Axios 是基于 Promise 的 HTTP 请求库，可用于浏览器和 Node.js，是 Vue 官方教程 Ajax 章节的推荐方案。

- 自动转换 JSON 数据
- 请求/响应拦截器
- 取消请求、超时设置
- 浏览器端自动防御 XSRF

```bash
npm install axios
```

# 基本使用

### GET（params 写查询字符串）
```JavaScript
import axios from 'axios'

// 快捷方法
const res = await axios.get('/api/users', {
	params: { page: 1, size: 10 },    // ?page=1&size=10
})
console.log(res.data)                 // 响应体

// 通用写法
const res2 = await axios({ url: '/api/users', method: 'get', params })
```

### POST（data 写请求体）
```JavaScript
// 默认 Content-Type: application/json
await axios.post('/api/users', { name: 'Hydran', age: 18 })

// 文件上传
const formData = new FormData()
formData.append('file', file)
await axios.post('/api/upload', formData, {
	headers: { 'Content-Type': 'multipart/form-data' }
})
```

### PUT / DELETE
```JavaScript
await axios.put('/api/users/1', { name: 'new' })
await axios.delete('/api/users/1', { params: { force: true } })
```

# 创建实例

实际项目不直接用全局 axios，而是用 `axios.create` 创建带默认配置的实例（可创建多个对接不同服务）：
```JavaScript
// utils/request.js
const request = axios.create({
	baseURL: import.meta.env.VITE_API_BASE,   // 环境变量区分开发/生产
	timeout: 10000,                            // 超时时间
	headers: { 'Content-Type': 'application/json' },
})
export default request
```

# 拦截器

在请求前/响应后统一处理（token 注入、错误提示、数据剥离）：
```JavaScript
// 请求拦截：注入 token
request.interceptors.request.use((config) => {
	const token = localStorage.getItem('token')
	if (token) config.headers.Authorization = `Bearer ${token}`
	return config            // 必须返回 config
}, (error) => Promise.reject(error))

// 响应拦截：统一处理业务码与错误
request.interceptors.response.use((response) => {
	const { code, data, message } = response.data
	if (code !== 0) {
		ElMessage.error(message)
		return Promise.reject(new Error(message))
	}
	return data               // 直接返回业务数据，调用方少取一层
}, (error) => {
	// HTTP 错误（401 / 404 / 500...）
	if (error.response?.status === 401) {
		// 清除登录态，跳转登录页
	}
	ElMessage.error(error.response?.data?.message || '网络异常')
	return Promise.reject(error)
})
```

# 响应结构

| 字段 | 说明 |
|---|---|
| `data` | 服务器响应体（已自动 JSON 解析） |
| `status` | HTTP 状态码 |
| `statusText` | 状态描述 |
| `headers` | 响应头 |
| `config` | 请求配置 |

注意：响应拦截器加工后，调用方拿到的可能已是剥离后的 data。

# 并发请求

```JavaScript
// 直接用 Promise.all
const [users, orders] = await Promise.all([
	request.get('/users'),
	request.get('/orders'),
])
```

# 取消请求

```JavaScript
const controller = new AbortController()

request.get('/api/list', { signal: controller.signal })

// 组件卸载或重复请求时取消
controller.abort()
```
（v0.22+ 推荐标准的 AbortController，替代旧的 CancelToken）

# Vue3 中的使用姿势

- **不推荐**挂到全局属性：`app.config.globalProperties.$http = axios`（类型支持差、难以 Mock）
- **推荐**：按模块封装 api 函数，组件直接 import
```JavaScript
// api/user.js
import request from '@/utils/request'
export const getUserList = (params) => request.get('/users', { params })
export const createUser = (data) => request.post('/users', data)
```
```Vue
<script setup>
import { ref, onMounted } from 'vue'
import { getUserList } from '@/api/user'
const list = ref([])
const loading = ref(false)
onMounted(async () => {
	loading.value = true
	try { list.value = await getUserList({ page: 1 }) }
	finally { loading.value = false }
})
</script>
```

# 跨域与代理

开发环境用 Vite 代理解决 CORS：
```JavaScript
// vite.config.js
export default {
	server: {
		proxy: {
			'/api': {
				target: 'http://localhost:3000',
				changeOrigin: true,
				// rewrite: (path) => path.replace(/^\/api/, ''),
			}
		}
	}
}
```
生产环境由 Nginx 反向代理或后端开启 CORS。

# 注意事项

- ❌ GET 请求把参数写在 data 里（无效，要用 params）
- ❌ 忘记处理 reject，导致 unhandled rejection
- ❌ 响应拦截里 return response.data 后，调用方又取一次 .data（注意约定）
- ✅ 统一封装（实例 + 拦截器 + api 模块），组件里不直接 import axios
