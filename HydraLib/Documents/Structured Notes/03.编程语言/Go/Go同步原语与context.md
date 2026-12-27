# Go 同步原语与 context

channel 传递数据所有权；这一篇的设施管理**共享状态**与**任务生命周期**。选用顺序：先考虑能不能不共享 → 单变量用 atomic → 结构化状态用 Mutex → 等待与编排用 WaitGroup/errgroup → 取消与超时用 context。

## Mutex / RWMutex

```go
var mu sync.Mutex
mu.Lock()
defer mu.Unlock()               // Lock 之后第一件事写 defer

var rw sync.RWMutex
rw.RLock(); rw.RUnlock()        // 读锁：多个读者并发持有
rw.Lock()                       // 写锁：独占
rw.TryLock()                    // 1.18+：非阻塞尝试
```

- **不可重入**：同一 goroutine 二次 Lock 直接死锁——锁没有所有者概念
- **不可拷贝**：内含状态，拷贝出的两把锁互不知晓（vet 的 copylocks 检查）
- 内部有正常/饥饿两种模式（1.9+）：等待超过 1ms 自动切换为公平排队，避免长尾延迟
- RWMutex 只在**读多写少**时划算（RLock 本身有原子开销）；更细的控制用分片——大 map 按 key 哈希拆成 N 份，各持一把锁

## WaitGroup：等待一组 goroutine

```go
var wg sync.WaitGroup
for i := 0; i < 8; i++ {
    wg.Add(1)                   // 启动前 Add（或循环外 wg.Add(8)）
    go func(id int) {
        defer wg.Done()
        work(id)
    }(i)
}
wg.Wait()                       // 计数归零时返回

wg.Go(func() { work(i) })       // 1.25+：自动完成 Add/Done
```

- 计数器有状态，**按指针传递**，不可拷贝
- 典型错误：在 goroutine 内部 Add——与 Wait 竞争，可能导致 Wait 提前返回

## sync.Once：只执行一次

```go
var once sync.Once
var cfg *Config
func GetConfig() *Config {
    once.Do(func() { cfg = loadConfig() })  // 并发调用只执行一次，其余阻塞等待其完成
    return cfg
}
```

1.21+ 提供封装好的变体：`sync.OnceFunc(f)`、`sync.OnceValue(f)`（带返回值的单次计算）。

## atomic：原子操作

```go
var n atomic.Int64              // 1.19+ 类型封装：Int64/Uint64/Bool/Pointer[T]
n.Add(1); n.Load(); n.Store(3)
n.CompareAndSwap(old, new)      // CAS：当前值 == old 时才写入 new

var v atomic.Value              // 任意类型的整值替换（如配置快照热更新）
v.Store(snapshot)
cur := v.Load().(*Config)
```

CAS 循环——无锁更新状态的通用形状：

```go
for {
    old := state.Load()
    newv := transform(old)
    if state.CompareAndSwap(old, newv) { break }    // 失败说明被并发修改，重读重试
}
```

- 原子性只覆盖**单变量的单次操作**；多变量一致性仍需锁，或把状态编码进一个字
- Go 的 atomic 统一使用最强内存序（seq_cst），不像其他语言提供内存序分档
- 适用：计数器、标志位、单指针替换；临界区内有多步逻辑就用 Mutex

## sync.Map：特定场景的并发 map

```go
var m sync.Map
m.Store("k", v)
v, ok := m.Load("k")
m.LoadOrStore("k", def)         // 原子的“不存在则写入”
m.Delete("k")
m.Range(func(k, v any) bool { return true })    // 遍历（无序）
```

- 内部是 read（原子读、无锁）+ dirty（加锁写）双表：**读多写少、key 集合稳定**时读路径完全无锁
- 通用场景用 `map + RWMutex`（或分片）更直观且类型安全（sync.Map 的值是 any）
- 1.24 原生 map 更快后，其优势场景进一步收窄

## sync.Pool：临时对象缓存

```go
var bufPool = sync.Pool{ New: func() any { return new(bytes.Buffer) } }

buf := bufPool.Get().(*bytes.Buffer)
buf.Reset()                     // 取出先重置：拿到的是复用的“脏”对象
defer bufPool.Put(buf)
```

- 每轮 GC 会把缓存降级（victim），再上一轮的直接丢弃——**池只能降低分配频率，不能存状态**
- 按 P 本地缓存，无锁快路径；对高频临时对象（编码 buffer、消息结构）显著减少堆分配（与 GC 的关系见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]]）
- 小值类型装入 any 会重新产生分配——池“较大的对象”才有净收益

## errgroup：结构化的任务组（golang.org/x/sync/errgroup）

```go
g, ctx := errgroup.WithContext(context.Background())
g.SetLimit(8)                                   // 最多 8 个并发
for _, u := range urls {
    g.Go(func() error { return fetch(ctx, u) }) // 任一任务出错 → ctx 被取消
}
if err := g.Wait(); err != nil { }              // 返回第一个非 nil 错误
```

WaitGroup + 第一个错误 + 取消传播的组合，批量并发任务（多路拉取、并行写回）的标准写法。

## context：取消、超时与请求级数据

context 是**跨 goroutine 边界传播取消信号、截止时间、请求元数据**的标准机制，组织成一棵树：子 context 随父取消，反之不然。

```go
ctx := context.Background()                     // 根；context.TODO() 是占位
ctx, cancel := context.WithCancel(parent)       // 手动取消
ctx, cancel := context.WithTimeout(parent, 3*time.Second)   // 超时
ctx, cancel := context.WithDeadline(parent, time.Time)      // 绝对时刻
ctx = context.WithValue(parent, key, val)       // 请求级元数据

defer cancel()                                  // ★ 必须调用（vet: lostcancel 检查）
```

- `ctx.Done() <-chan struct{}`：取消时关闭该 channel（广播）；`ctx.Err()` 返回 `Canceled` 或 `DeadlineExceeded`
- **context 只发信号，不主动中断任何人**——下游的长操作必须自己监听 Done：

```go
select {
case res := <-blockingOp():
    return use(res)
case <-ctx.Done():
    return ctx.Err()
}
```

- 标准库 IO 全部接入 context：`db.QueryContext`、`http.NewRequestWithContext`——超时能真正中断底层操作
- HTTP 服务端从 `r.Context()` 获取请求 context：客户端断开时自动取消，向下游传播即止损

**WithValue**：只传请求级元数据（trace id、登录态），不传业务参数——函数签名应显式表达依赖。key 用自定义类型防止跨包冲突：

```go
type ctxKey string
const userIDKey ctxKey = "userID"
uid, _ := ctx.Value(userIDKey).(uint64)
```

**实现要点**：cancelCtx 持有 `children map`，取消时逐个取消子节点并 `close(done)` 广播；子节点在父存活期间登记在 children 里，不调 cancel 就一直占用内存——这就是必须 `defer cancel()` 的原因。WithValue 沿父链向上 O(n) 查找。

**惯例**：context 作为函数第一个参数命名为 `ctx`，逐层传递，不存进 struct 长期持有（会把请求级生命周期拖长）。

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]]
