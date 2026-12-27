# Go 测试与性能分析

## 单元测试

测试文件命名 `xxx_test.go`，与被测文件同目录；测试函数 `TestXxx(t *testing.T)`：

```go
func TestAdd(t *testing.T) {
    cases := []struct {
        name       string
        a, b, want int
    }{
        {"positive", 1, 2, 3},
        {"zero", 0, 0, 0},
    }
    for _, c := range cases {
        t.Run(c.name, func(t *testing.T) {       // 子测试：独立报告，可用 -run 过滤
            if got := Add(c.a, c.b); got != c.want {
                t.Errorf("Add(%d,%d) = %d, want %d", c.a, c.b, got, c.want)
            }
        })
    }
}
```

- `t.Error(f)` 标记失败后继续执行；`t.Fatal(f)` 立即终止当前测试
- `t.Parallel()`：与其他标记了并行的测试并发执行
- `t.Cleanup(fn)`：注册清理函数（测试结束后执行，跨子测试可靠触发）
- 运行：`go test ./...`；`-run TestAdd/sub` 选择用例；`-v` 详细输出；`-count=1` 禁用结果缓存
- 标准库只提供基础 API，断言库常用 testify
- **竞态检测**：`go test -race ./...`——并发 bug 的第一排查工具，CI 必开

## 模糊测试（1.18+）

```go
func FuzzParsePacket(f *testing.F) {
    f.Add([]byte{0x01, 0x02})                     // 种子输入
    f.Fuzz(func(t *testing.T, data []byte) {      // 参数类型决定输入生成器
        ParsePacket(data)                         // panic / t.Error 即为失败
    })
}
// go test -fuzz=FuzzParsePacket -fuzztime 30s
```

发现的失败用例写入 `testdata/` 成为永久回归用例。适合解析器、协议、编解码代码。

## 基准测试

```go
func BenchmarkBroadcast(b *testing.B) {
    r := NewRoom(100)
    b.ResetTimer()                                // 排除初始化耗时
    for i := 0; i < b.N; i++ {
        r.Broadcast(msg)
    }
}
```

```bash
go test -bench . -benchmem -benchtime 2s
# BenchmarkBroadcast-8    1234567    987.6 ns/op    120 B/op    3 allocs/op
```

- 核心指标：**allocs/op**（每次操作的堆分配次数）与 ns/op
- 优化流程：基准建立基线 → 修改 → 对比 → 回归验证；`b.Run` 可分组，`b.ReportAllocs()` 单独强制输出分配

## 覆盖率

```bash
go test -coverprofile=c.out ./...
go tool cover -html=c.out        # 浏览器中按行查看覆盖情况
```

## pprof：性能剖析

HTTP 服务接入：

```go
import _ "net/http/pprof"        // 注册到 http.DefaultServeMux
go http.ListenAndServe("localhost:6060", nil)   // 独立端口，与业务隔离
```

抓取与分析：

```bash
go tool pprof http://localhost:6060/debug/pprof/profile?seconds=30   # CPU 采样 30 秒
go tool pprof http://localhost:6060/debug/pprof/heap                 # 堆：存活/累计分配
go tool pprof -http=:8080 cpu.pb.gz                                  # Web UI：火焰图与调用图
```

| 剖面 | 回答的问题 |
|---|---|
| profile（CPU） | CPU 时间花在哪个函数 |
| heap | 谁在分配、谁占着内存 |
| goroutine | goroutine 数量与堆栈（`?debug=2` 直接看文本栈，定位卡住点） |
| block | 锁与 channel 等待（需 `runtime.SetBlockProfileRate`） |
| mutex | 锁竞争（需 `runtime.SetMutexProfileFraction`） |

典型对应关系：CPU 剖面里 `runtime.gcBgMarkWorker` 显眼 → 分配过多（查逃逸、对象复用）；goroutine 数量持续上涨 → 泄漏；block 排名高 → 锁竞争（缩临界区、分片）。

## 执行跟踪 trace

```bash
curl -o trace.out "http://localhost:6060/debug/pprof/trace?seconds=5"
go tool trace trace.out
```

pprof 回答“谁最热”，trace 回答“时间去哪了”：调度延迟、GC 与业务的重叠程度、syscall 阻塞、goroutine 生命周期。1.25 的 `trace.FlightRecorder` 支持常驻低开销采集，出问题时再导出分析。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go工程实践|Go工程实践]]
