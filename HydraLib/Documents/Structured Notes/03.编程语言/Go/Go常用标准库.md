# Go 常用标准库

## fmt：格式化 IO

```go
fmt.Println / Printf / Sprintf / Errorf
```

常用动词：`%v`（默认格式）、`%+v`（结构体带字段名）、`%#v`（Go 语法表示）、`%T`（类型名）、`%d %s %q %x %t %f %p`；`fmt.Errorf` 的 `%w` 用于错误包装（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]]）。

## strings / strconv

```go
strings.Contains / HasPrefix / HasSuffix / Index
strings.Split(s, sep) / strings.Join(parts, sep)
strings.TrimSpace / ToLower / ToUpper / ReplaceAll
a, b, _ := strings.Cut(s, sep)           // 1.18+：按第一个 sep 切成两段

var b strings.Builder                     // 循环拼接的标准做法
b.WriteString(x)                          // 内部累积字节，避免每次拼接重新分配
b.Grow(n)                                 // 可预分配
s := b.String()

strconv.Itoa(42) / strconv.Atoi("42")     // int ↔ string（Atoi 带 error）
strconv.ParseFloat / ParseBool / FormatFloat
strconv.Quote / Unquote
```

## time

```go
now := time.Now()
d := 2 * time.Hour                        // Duration：int64 纳秒
now.Add(d) / now.Sub(t) / now.Before(t) / now.After(t)

now.Format("2006-01-02 15:04:05")         // 格式化用“参考时间”锚点：2006-01-02 15:04:05 MST
t2, err := time.Parse(layout, s)          // 输入无时区信息时按 UTC 解析
t2, err := time.ParseInLocation(layout, s, time.Local)   // 按指定时区解析
now.Unix() / now.UnixMilli()              // 秒 / 毫秒时间戳

timer := time.NewTimer(d); timer.Reset(d); timer.Stop()
ticker := time.NewTicker(d); ticker.Stop()   // 用完必须 Stop
time.AfterFunc(d, fn)
```

- time.Time 内含**单调时钟**：同进程内的 Sub/Before/After 不受系统时间跳变影响；序列化后单调部分丢失
- time.Time 是不可变的值类型，按值传递；时区用 `time.LoadLocation("Asia/Shanghai")` 加载

## encoding/json

```go
type User struct {
    Name  string          `json:"name"`
    HP    int             `json:"hp,omitempty"`     // 零值时省略字段
    Pwd   string          `json:"-"`                // 永不参与序列化
    Extra json.RawMessage `json:"extra"`            // 保留原始字节，延迟解析
}
data, err := json.Marshal(u)
err = json.Unmarshal(data, &u)

dec := json.NewDecoder(r)                 // 流式解码（HTTP body、大文件）
dec.DisallowUnknownFields()               // 未知字段报错（严格模式）
dec.UseNumber()                           // 数字解析为 json.Number 而非 float64
enc := json.NewEncoder(w)                 // 流式编码
```

- 未导出字段不参与序列化；time.Time 序列化为 RFC3339 文本
- 标准库基于反射，性能敏感场景可用代码生成/汇编加速的第三方库（easyjson、sonic）
- 1.25 实验性 `encoding/json/v2`（GOEXPERIMENT=jsonv2）：重写的实现，性能更好、错误信息更清晰

## net/http

```go
// 服务端
mux := http.NewServeMux()
mux.HandleFunc("GET /users/{id}", handler)    // 1.22+：方法 + 路径参数模式
srv := &http.Server{
    Addr: ":8080", Handler: mux,
    ReadHeaderTimeout: 5 * time.Second,        // 超时逐项显式设置，防慢连接占用资源
    ReadTimeout: 10 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 120 * time.Second,
}
srv.ListenAndServe()
srv.Shutdown(ctx)                              // 优雅关闭：停止接收新连接，等待存量请求完成

// 客户端：进程内复用同一个实例（内含连接池）
client := &http.Client{ Timeout: 10 * time.Second }   // Timeout 覆盖整个请求周期
resp, err := client.Get("https://example.com")
defer resp.Body.Close()                        // 不 Close 会泄漏连接
io.Copy(io.Discard, resp.Body)                 // 读完（或排空）才能复用 keep-alive 连接
```

Gin 等框架的 Engine 实现了 `http.Handler`，可直接作为 `Server.Handler` 使用（见[[HydraLib/Documents/Structured Notes/04.软件开发/后端开发/Gin/01.Gin入门与路由|01.Gin入门与路由]]）。

## io：流的抽象

```go
type Reader interface { Read(p []byte) (n int, err error) }
type Writer interface { Write(p []byte) (n int, err error) }
type Closer interface { Close() error }
```

- 一方法接口自由组合：文件、网络连接、内存字节（bytes.Reader）、压缩流都实现同一套接口——函数接受 `io.Reader` 即可处理一切来源
- 常用：`io.Copy(dst, src)`、`io.ReadAll(r)`（大小可控时再用）、`io.MultiReader / MultiWriter / TeeReader`
- 缓冲：`bufio.Reader / bufio.Writer` 包装减少 syscall；Writer 用完要 `Flush`

## log/slog：结构化日志（1.21+）

```go
logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
slog.SetDefault(logger)

logger.Info("request", "method", r.Method, "path", r.URL.Path, "cost", cost)
logger.Error("db failed", "err", err)        // 错误字段的惯例名是 err
logger = logger.With("service", "gate")      // 公共字段附加
```

键值对结构化输出、机器可解析；文本版用 `slog.NewTextHandler`。第三方 zap/zerolog 性能更强，通常适配到 slog 接口统一使用。

## os / path/filepath / flag

```go
os.ReadFile("cfg.json") / os.WriteFile("out.txt", data, 0o644)   // 小文件一步到位
os.Open / os.Create                           // 返回 *os.File，记得 Close
f.ReadDir(".")                                // 目录项
filepath.Join("configs", name)                // 跨平台路径拼接（永远用它，别手写 /）
filepath.WalkDir(root, fn)                    // 遍历目录树
os.Getenv("PORT") / os.LookupEnv("PORT")      // 后者区分“未设置”
flag.String("port", "8080", "listen port"); flag.Parse()
```

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]] [[HydraLib/Documents/Structured Notes/04.软件开发/后端开发/Gin/学习导航|_目录]]
