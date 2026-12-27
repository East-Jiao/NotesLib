# 安装与配置

```bash
npm install vue-router@4
```

```JavaScript
// router/index.js
import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/Home.vue'

const routes = [
	{ path: '/', name: 'home', component: Home },
	{ path: '/about', name: 'about', component: () => import('@/views/About.vue') },  // 懒加载
]

export const router = createRouter({
	history: createWebHistory(),   // history 模式
	routes,
})
```
```JavaScript
// main.js
app.use(router)
```

模板内置组件：
```Vue
<router-link to="/about">跳转（渲染为 a 标签）</router-link>
<router-view />   <!-- 匹配组件的出口 -->
```

# 两种路由模式

| 对比 | hash | history |
|---|---|---|
| URL 形式 | `/#/about` | `/about` |
| 实现 | hashchange 监听 | History API（pushState / popstate） |
| 服务器配置 | 不需要（# 后不发给服务器） | **需要**：所有路径回退到 index.html，否则刷新 404 |
| SEO | 较差 | 较好 |

history 模式部署（Nginx）：
```nginx
location / {
	try_files $uri $uri/ /index.html;
}
```

# 路由配置详解

### 动态路由参数
```JavaScript
{ path: '/user/:id', component: User }
// /user/123 → route.params.id = '123'
{ path: '/news/:id?' }   // 可选参数
```

### 查询参数
```JavaScript
// /search?keyword=vue&page=1 → route.query.keyword
```

### props 传参（解耦组件与路由）
```JavaScript
{ path: '/user/:id', component: User, props: true }
// 组件中直接 defineProps(['id'])，不用依赖 route
```

### 嵌套路由（子路由）
```JavaScript
{
	path: '/user',
	component: UserLayout,          // 父组件里要有 <router-view/>
	children: [
		{ path: '', component: UserProfile },      // /user 默认子路由
		{ path: 'posts', component: UserPosts },   // /user/posts
	]
}
```

### 重定向、别名、404
```JavaScript
{ path: '/', redirect: '/home' },
{ path: '/home', alias: '/index', component: Home },
{ path: '/:pathMatch(.*)*', name: 'not-found', component: NotFound },  // 兜底 404
```

# 编程式导航

```JavaScript
import { useRouter, useRoute } from 'vue-router'
const router = useRouter()   // 操作（跳转）
const route = useRoute()     // 读取（当前路由信息）

router.push('/user/123')                                       // 跳转（产生历史记录）
router.push({ name: 'user', params: { id: 123 } })             // 命名路由 + params
router.push({ path: '/search', query: { keyword: 'vue' } })    // query 参数
router.replace('/login')                                       // 替换当前记录（不产生历史）
router.back()  // router.forward() / router.go(-1)
```

| 读取 | 说明 |
|---|---|
| `route.params` | 动态参数对象 |
| `route.query` | 查询参数对象 |
| `route.path / fullPath` | 路径（fullPath 含 query/hash） |
| `route.name / meta` | 命名与元信息 |

**params 注意**：`path` 与 `params` 不能同时使用；仅用 `name + params` 时刷新页面后 params 丢失（query 会保留在 URL 中，需要持久参数用动态路径或 query）。

# 导航守卫（路由拦截）

### 三类守卫
| 类别 | 钩子 | 场景 |
|---|---|---|
| 全局 | `router.beforeEach` / `beforeResolve` / `afterEach` | 登录校验、进度条 |
| 路由独享 | 配置里 `beforeEnter` | 单条路由权限 |
| 组件级 | `onBeforeRouteUpdate` / `onBeforeRouteLeave` | 离开确认、同组件参数变化刷新 |

```JavaScript
// 全局前置守卫：登录拦截 + 动态标题
router.beforeEach((to, from) => {
	const token = localStorage.getItem('token')
	if (to.meta.requiresAuth && !token) {
		// 返回 false 取消导航；返回路由地址则重定向；返回 undefined/true 放行
		return { path: '/login', query: { redirect: to.fullPath } }
	}
	document.title = to.meta.title || '默认标题'
})

// 路由独享
{ path: '/admin', component: Admin, beforeEnter: (to, from) => { /* ... */ } }

// 组件内（组合式 API）
import { onBeforeRouteLeave } from 'vue-router'
onBeforeRouteLeave((to, from) => {
	const answer = window.confirm('确定离开？')
	if (!answer) return false
})
```

完整导航解析流程：beforeEach → beforeRouteUpdate → beforeEnter → 解析异步路由组件 → beforeRouteEnter → beforeResolve → 确认导航 → afterEach → DOM 更新。
补充：流程最前是失活组件的 `beforeRouteLeave`（先于全局 beforeEach 执行）；`beforeRouteEnter` 仅选项式 API 可用（组合式 API 没有对应的 onBeforeRouteEnter），它传给 `next` 的回调在 DOM 更新后调用。

# 动态路由（权限菜单常用）

```JavaScript
// 登录后按权限添加路由
router.addRoute({ path: '/admin', name: 'admin', component: Admin })
router.addRoute('admin', { path: 'logs', component: Logs })   // 作为 admin 的子路由
router.removeRoute('admin')

// 动态添加后跳转到目标路由
router.replace(router.currentRoute.value.fullPath)
```
注意：官方提示在导航守卫内添加/删除路由时，应**返回重新导航的目标地址**，不要调用 `router.replace()` 强行中断。

# 其他常用能力

### 路由元信息 meta
```JavaScript
{ path: '/admin', meta: { requiresAuth: true, title: '后台', roles: ['admin'] } }
```

### 滚动行为
```JavaScript
const router = createRouter({
	history: createWebHistory(),
	routes,
	scrollBehavior(to, from, savedPosition) {
		if (savedPosition) return savedPosition   // 浏览器前进/后退
		if (to.hash) return { el: to.hash }       // 锚点
		return { top: 0 }                         // 回到顶部
	}
})
```

### 懒加载与分包
`component: () => import('...')` 自动代码分割，首屏更快。

### 缓存路由组件
```Vue
<RouterView v-slot="{ Component }">
	<KeepAlive :include="['Home']">
		<component :is="Component" />
	</KeepAlive>
</RouterView>
```

# 注意事项

- ❌ 部署后不配置 history 回退，刷新 404
- ❌ 用 path 配 params 传参
- ❌ 子路由 path 以 `/` 开头（会被当作根路径）
- ✅ 跳转同一组件仅参数变化时组件**不会重建**（需 watch `route.params` 或用 onBeforeRouteUpdate）
