# Go 性能优化与 pprof 实战

> 难度：★4 · 前置：[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] · 定位：性能优化岗/游戏服深挖题的答案框架

## 方法论：先测量，再优化

Go 的性能排查自带工具链，`net/http/pprof` 一行接入：

```go
import _ "net/http/pprof"
go http.ListenAndServe("localhost:6060", nil)   // 独立端口，不进业务
```

然后 `go tool pprof` 抓四类剖析：

| 剖面 | 命令 | 回答的问题 |
|---|---|---|
| CPU | `pprof http://.../debug/pprof/profile?seconds=30` | CPU 时间花在哪个函数 |
| 堆内存 | `/debug/pprof/heap` | 谁在分配、谁在占着 |
| goroutine | `/debug/pprof/goroutine` | 泄漏（数量异常增长）/死锁 |
| 阻塞 | `/debug/pprof/block`（需开 runtime.SetBlockProfileRate） | 锁/channel 等待 |

**火焰图**：`go tool pprof -http=:8080 <profile>` 自带 Web UI——横轴宽度=CPU 占比，层级=调用链，一眼定位热点。

## 四大症状与药方（游戏服实战）

### 1. CPU 热点：GC 占比高（runtime.gcBgMarkWorker 显眼）

→ 堆分配太多。药方：逃逸分析（`-gcflags=-m`）找逃逸点 → **sync.Pool 复用**、预分配 slice、避免 interface 装箱（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]]）

### 2. 内存持续增长：goroutine 泄漏

→ goroutine 数只涨不跌。典型：发送阻塞在无人接收的 channel。药方：所有长生命周期 goroutine 必须有退出路径（context/ done channel）；`goleak` 库进测试

### 3. 延迟抖动：GC STW 或锁竞争

→ block profile 看锁等待排名。药方：缩临界区、分片锁（shard map）、读多写少换 `sync.RWMutex` 或 atomic；STW 频繁则 GOGC 调大换内存

### 4. 频繁 syscall：小包读写

→ 聚合写（攒 buffer 一次 flush）、用 bufio 包装

## bench 语法（写代码验证优化）

```go
func BenchmarkRoomBroadcast(b *testing.B) {
    r := NewRoom(100)
    b.ResetTimer()
    for i := 0; i < b.N; i++ {
        r.Broadcast(msg)
    }
}
// go test -bench . -benchmem    → 每次操作的 ns/op 与 allocs/op（分配次数是核心指标）
```

**优化闭环**：benchmem 记基线 → 改 → 对比 allocs/op 与 ns/op → 回归测试。没有数字的「优化」都是猜。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go游戏服务器|Go游戏服务器]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go工程实践|Go工程实践]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/学习导航|Go目录]]
