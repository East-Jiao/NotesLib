# HTTP 概述

HyperText Transfer Protocol，基于 **TCP**（默认 80 端口）的应用层协议，采用**请求-响应**模式。

特点：
- **无状态**：每次请求相互独立，服务器不记忆客户端（靠 Cookie/Session/Token 补充状态）
- 灵活可扩展：传输任意类型数据，靠 `Content-Type` 标识
- 明文传输（安全性由 HTTPS 补充，见下文）

# 报文结构

### 请求报文
```plaintext
GET /api/users?page=1 HTTP/1.1        ← 请求行：方法 路径 版本
Host: example.com                     ← 请求头（键值对）
User-Agent: Mozilla/5.0
Accept: application/json
Cookie: sessionid=abc123
                                      ← 空行（分隔头部与正文）
{"name":"Hydran"}                     ← 请求体（GET 一般没有）
```

### 响应报文
```plaintext
HTTP/1.1 200 OK                       ← 状态行：版本 状态码 短语
Content-Type: application/json
Content-Length: 28
Set-Cookie: sessionid=abc123
                                      ← 空行
{"code":0,"data":[...]}               ← 响应体
```

# 请求方法

| 方法 | 说明 | 幂等 | 安全 |
|---|---|---|---|
| GET | 获取资源，参数在 URL | ✅ | ✅ |
| POST | 提交数据/创建资源，数据在请求体 | ❌ | ❌ |
| PUT | 全量更新（存在则替换） | ✅ | ❌ |
| DELETE | 删除资源 | ✅ | ❌ |
| PATCH | 部分更新 | 不一定 | ❌ |
| HEAD | 只要响应头不要正文（探查） | ✅ | ✅ |
| OPTIONS | 询问支持的方法（CORS 预检用） | ✅ | ✅ |

**幂等**：执行一次和执行多次的效果相同。

### GET vs POST
| 对比 | GET | POST |
|---|---|---|
| 参数位置 | URL 查询字符串 | 请求体 |
| 长度限制 | 受 URL/浏览器限制（约 2KB~8KB） | 理论无限制 |
| 缓存 | 可被浏览器缓存/收藏/历史记录 | 不缓存 |
| 语义 | 获取，不产生副作用 | 提交，产生副作用 |

# 状态码

| 分类 | 含义 |
|---|---|
| 1xx | 信息提示（101 协议切换，WebSocket 用） |
| 2xx | 成功 |
| 3xx | 重定向 |
| 4xx | **客户端**错误 |
| 5xx | **服务端**错误 |

高频状态码速查：

| 状态码 | 含义 |
|---|---|
| 200 | 成功 |
| 204 | 成功但无返回体 |
| 301 / 302 | 永久/临时重定向（301 可被浏览器缓存） |
| 304 | 协商缓存命中，用本地缓存 |
| 400 | 请求参数/格式错误 |
| 401 | 未认证（没登录/Token 失效） |
| 403 | 已认证但无权限 |
| 404 | 资源不存在 |
| 429 | 请求过于频繁（限流） |
| 500 | 服务器内部异常 |
| 502 / 504 | 网关收到无效响应/网关上游超时（Nginx 后端挂了常见） |

# 常见头部字段

| 头部 | 作用 |
|---|---|
| `Host` | 目标域名（1.1 必带，支持虚拟主机） |
| `Content-Type` | 正文的媒体类型：`application/json`、`multipart/form-data`（文件上传）、`x-www-form-urlencoded`（表单默认） |
| `Cookie` / `Set-Cookie` | 客户端携带/服务端下发状态 |
| `Authorization` | 认证凭证（如 `Bearer <token>`） |
| `Cache-Control` / `Expires` | 强缓存策略 |
| `Last-Modified` / `ETag` | 协商缓存标识 |
| `Origin` / `Access-Control-Allow-Origin` | CORS 跨域控制 |
| `Connection: keep-alive` | 长连接（1.1 默认开启） |

# Cookie 与 Session

| 对比 | Cookie | Session |
|---|---|---|
| 存储位置 | **客户端**浏览器 | **服务端** |
| 安全性 | 可被查看/篡改，勿存敏感信息 | 相对安全 |
| 容量 | 约 4KB | 服务端存储，可大 |
| 生命周期 | 可设 Expires/Max-Age，可持久 | 一般随会话结束/超时销毁 |
| 关系 | 通常只存一个 sessionid | 通过请求里的 sessionid 找到服务端会话 |

现代前后端分离多用 **Token（JWT）**：服务端不存会话，签名自包含用户信息，天然支持分布式与跨域。

# 缓存机制

### 强缓存（不发请求，直接用本地）
- `Cache-Control: max-age=31536000`（相对时间，优先级高，HTTP/1.1）
- `Expires: Wed, 06 Sep 2026 12:00:00 GMT`（绝对时间，受本机时钟影响）

### 协商缓存（问服务器资源是否变化，变化返回 200 + 新资源，没变返回 304）
- `Last-Modified / If-Modified-Since`：按最后修改时间
- `ETag / If-None-Match`：按内容指纹（优先级更高，解决 1 秒内多次修改问题）

典型策略：HTML 不缓存或协商缓存，带 hash 文件名的 JS/CSS 强缓存一年。

# 版本演进

| 版本 | 关键特性 |
|---|---|
| HTTP/1.0 | 每个请求一个 TCP 连接（短连接） |
| **HTTP/1.1** | 持久连接（keep-alive 默认）、管线化、Host 头、分块传输 chunked、断点续传（Range） |
| **HTTP/2** | 二进制分帧、**多路复用**（一个连接并发多个流，解决队头阻塞的应用层部分）、头部压缩 HPACK、服务器推送 |
| **HTTP/3** | 基于 **QUIC（UDP）**，彻底解决 TCP 层队头阻塞、连接迁移（换网络不掉线）、0-RTT 建连 |

1.1 的队头阻塞：同一连接上前一请求未响应，后续请求排队；HTTP/2 用多路复用解决应用层排队，但 TCP 层丢包仍会阻塞所有流 → 3 改用 UDP。

# HTTPS

HTTP over TLS/SSL，默认 **443** 端口。= 明文 HTTP + TLS 加密层，防窃听、防篡改、防冒充。

### TLS 握手核心流程（简化，TLS1.2）
```plaintext
① 客户端 → 服务端：ClientHello（支持的加密套件、随机数）
② 服务端 → 客户端：ServerHello（选定套件、随机数）+ 证书（含公钥）
③ 客户端验证证书（CA 签名链、域名、有效期），生成预主密钥并用公钥加密发给服务端
④ 双方用两个随机数 + 预主密钥算出对称会话密钥，之后用对称加密通信
```

### 加密设计（混合加密）
- **非对称加密**（RSA/ECDHE）：只在握手阶段交换密钥——解决密钥分发问题，但慢
- **对称加密**（AES/ChaCha20）：会话数据传输——快，密钥只在双方手里

### 证书体系
证书 = 域名信息 + 公钥 + CA 数字签名。浏览器内置根 CA 公钥，逐级验证签名链；验证失败报证书错误（可能被中间人劫持）。

| 对比 | HTTP | HTTPS |
|---|---|---|
| 端口 | 80 | 443 |
| 加密 | 明文 | TLS 混合加密 |
| 校验 | 无 | MAC 防篡改 |
| 身份 | 不验证 | 证书验证服务器身份 |
| 开销 | 无 | 握手开销（会话复用可缓解）、证书费用（免费 Let's Encrypt） |

# 跨域与 CORS

浏览器同源策略：协议+域名+端口任一不同即跨域，XHR/fetch 默认被拦截（服务器能收到请求，浏览器拦截响应）。
解决：服务端返回 CORS 头 `Access-Control-Allow-Origin`；非简单请求（如带自定义头的 JSON POST）先发 `OPTIONS` 预检。开发期也可用 Vite 代理绕过（见[[HydraLib/Documents/Structured Notes/04.软件开发/前端开发/Vue3/Axios|Axios]]）。

# 注意事项

- ❌ 用 GET 传敏感数据（URL 会进日志、历史记录、Referer）
- ❌ 认为 404 一定是"地址写错"：也可能是后端路由未注册；502/504 优先查 Nginx 后面的服务是否存活
- ❌ Cookie 里存明文密码；JWT 不设过期时间
- ❌ 混淆 301/302：改版换域名用 301 传递权重；临时跳转用 302
- ✅ 抓包调试优先 Chrome DevTools 的 Network 面板；抓非浏览器流量用 Wireshark/Fiddler
