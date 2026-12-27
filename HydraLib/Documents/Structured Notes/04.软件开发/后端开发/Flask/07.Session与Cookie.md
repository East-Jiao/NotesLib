# Session与Cookie

### 为什么需要 Cookie 和 Session
**HTTP 协议是无状态的**：服务器处理完一个请求就"忘记"你，下一次请求服务器不知道你是谁。
但 Web 应用需要"记住"用户状态（是否登录、购物车内容、浏览偏好）。Cookie 和 Session 就是解决"无状态"问题的两大机制。

## Cookie（浏览器端存储）

### Cookie 机制
流程：
1. 服务器在响应头中发送 `Set-Cookie: theme=dark`
2. 浏览器收到后把 Cookie 存起来
3. 之后每次请求该域名，浏览器**自动**在请求头 `Cookie: theme=dark` 中带回

```
客户端                    服务器
  | 请求（无 Cookie）        |
  |------------------------>|
  | 响应 Set-Cookie: theme  |
  |<------------------------|
  | 请求 Cookie: theme=dark |
  |------------------------>|  服务器凭 Cookie 识别"老朋友"
```

### 读取 Cookie——request.cookies
```python
from flask import request

@app.route("/")
def index():
    theme = request.cookies.get("theme", "light")   # 读不到返回默认值
    return f"主题：{theme}"
```

### 设置 Cookie——response.set_cookie()
Cookie 只能通过**响应对象**设置，所以要用 `make_response()` 包装：

```python
from flask import make_response

@app.route("/set-theme")
def set_theme():
    resp = make_response("主题已设置")
    resp.set_cookie("theme", "dark", max_age=60*60*24)   # 有效期 24 小时
    resp.set_cookie("lang", "zh-CN", httponly=True)      # 禁止 JS 读取
    resp.set_cookie("token", "abc", secure=True)         # 仅 HTTPS 传输
    return resp

@app.route("/clear-theme")
def clear_theme():
    resp = make_response("已清除")
    resp.set_cookie("theme", "", max_age=0)   # 设空并立即过期 = 删除
    # 或 resp.delete_cookie("theme")
    return resp
```

**set_cookie 常用参数**：

| 参数 | 作用 | 默认 |
| :-- | :-- | :-- |
| `max_age` | 有效期（秒），超时后浏览器删除 | 会话级（关浏览器失效） |
| `expires` | 过期时间点（datetime） | 无 |
| `path` | 只在指定路径下发送 | `/` |
| `domain` | 只在指定域名下发送 | 当前域名 |
| `secure` | 仅通过 HTTPS 传输 | False |
| `httponly` | 禁止 JavaScript 读取（防 XSS 偷取） | True（Flask 默认） |
| `samesite` | `Lax`/`Strict`/`None`，防 CSRF | 未设置 |

### Cookie 的局限
- 大小限制约 **4KB**，存不了大数据
- 数据**明文**存在浏览器，用户可以看到（敏感信息勿存）
- 用户**可以修改** Cookie，服务器不能信任其中的数据
- 因此诞生了 Session：把数据存在服务端（或签名加密），Cookie 只存一个"凭证"

## Session（会话）

### Session 概念
Session 是"服务器为某个用户维护的一段会话数据"。传统实现（如 Java/ASP）把数据存在服务器内存/数据库，Cookie 里只存 session_id。

**Flask 的默认实现不同**：采用**客户端会话**——数据本身序列化后放进 Cookie，但用 `SECRET_KEY` 做**签名**（itsdangerous 库）。好处是不占服务器内存、天然支持多进程；代价是数据用户可见（但**无法篡改**，篡改后签名校验失败会视为无效会话）。

### 使用 Session
```python
from flask import Flask, session, redirect, url_for, request

app = Flask(__name__)
app.secret_key = "这是一个必须设置的密钥"     # 不设置则 session 无法使用！

@app.route("/")
def index():
    if "username" in session:
        return f"已登录：{session['username']}"
    return "未登录"

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        session["username"] = request.form["username"]
        session.permanent = True           # 持久化：关闭浏览器后仍保留 31 天
        return redirect(url_for("index"))
    return '<form method="post"><input name="username"><input type="submit"></form>'

@app.route("/logout")
def logout():
    session.clear()                        # 清空会话
    return redirect(url_for("index"))
```

**session 字典式操作**：

| 操作 | 写法 |
| :-- | :-- |
| 设置 | `session["key"] = value` |
| 获取 | `session.get("key", 默认值)` |
| 删除 | `session.pop("key", None)` |
| 清空 | `session.clear()` |
| 判断 | `"key" in session` |
| 设为持久 | `session.permanent = True` |

### SECRET_KEY——安全基石
- `SECRET_KEY` 用于**签名** session（以及 flash、CSRF token），**必须设置**，否则会报错或无法正常工作
- 生产环境**不能硬编码在代码里**，应从环境变量读取：
  ```python
  import os
  app.secret_key = os.environ.get("SECRET_KEY", "dev-only-key")
  ```
- 生成随机密钥：
  ```bash
  python -c "import secrets; print(secrets.token_hex())"
  ```

### session.permanent 与有效期
- `session.permanent = True`：会话变为"永久"，有效期由 `PERMANENT_SESSION_LIFETIME` 决定（默认 **31 天**）
- 不设置时，session 是"浏览器会话级"：**关闭浏览器即失效**
- `SESSION_REFRESH_EACH_REQUEST`（默认 True）：每次请求都顺延过期时间，活跃用户不会被踢下线

### 修改嵌套数据的大坑——session.modified
session 中存了列表/字典等可变对象，直接修改其内部，Flask **检测不到变化**，不会把新值写回 Cookie：

```python
@app.route("/add-item")
def add_item():
    if "items" not in session:
        session["items"] = []
    session["items"].append("新商品")
    session.modified = True        # 必须手动标记！否则修改不会保存
    return "已添加"
```

### Session 相关配置项

| 配置键 | 默认值 | 说明 |
| :-- | :-- | :-- |
| `SECRET_KEY` | None | 签名密钥，必须设置 |
| `SESSION_COOKIE_NAME` | `"session"` | Cookie 名称 |
| `SESSION_COOKIE_DOMAIN` | None | Cookie 的 Domain |
| `SESSION_COOKIE_PATH` | None | Cookie 的 Path |
| `SESSION_COOKIE_HTTPONLY` | True | 禁止 JS 访问 |
| `SESSION_COOKIE_SECURE` | False | 仅 HTTPS 发送（生产应设 True） |
| `SESSION_COOKIE_SAMESITE` | None | `Lax`/`Strict`/`None` |
| `PERMANENT_SESSION_LIFETIME` | `timedelta(days=31)` | 永久会话有效期 |
| `SESSION_REFRESH_EACH_REQUEST` | True | 每次请求刷新有效期 |

### 安全性总结
1. Flask 默认 session 数据**用户可见**（Base64 编码，可解码）——**不要存放密码、银行卡等敏感信息**，只存用户 ID 等标识
2. 数据**防篡改不防偷看**：签名保证没改过，但内容透明
3. `SESSION_COOKIE_SECURE=True`：生产环境强制 HTTPS 传输
4. `httponly` 默认已开启，防 XSS 脚本窃取
5. 需要存敏感数据、或 session 太大时，改用**服务端 Session**：如 `Flask-Session` 扩展把数据存到 Redis/数据库，Cookie 只存 session_id（见"中间件和扩展"篇）

### 小结
Cookie = 浏览器本地小存储（4KB、明文、可改），负责"记录"；Flask Session = 签名 Cookie，负责"身份与状态"，数据防篡改但可见。核心操作：`resp.set_cookie()` 设置、`request.cookies` 读取、`session` 字典式读写、`session.permanent` 控制有效期。面试常问"Cookie 与 Session 区别"，本页即可作答。
