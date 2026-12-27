# Go 游戏服务器架构

## 语言能力与游戏服的匹配点

- goroutine 模型：每连接、每房间一个执行体，逻辑按顺序写，不需要把状态机手工拆成异步回调
- channel/select：消息路由与跨 goroutine 编排的语言级支持
- 部署形态：静态编译单文件 + 交叉编译，适合多进程分布式部署
- 运行时可观测：pprof / trace 内建（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]]）

## 连接层：每连接一个 goroutine

```go
func (s *Server) handleConn(conn net.Conn) {
    defer conn.Close()
    reader := bufio.NewReader(conn)
    for {
        msg, err := readFrame(reader)       // 拆包：长度前缀 → 消息体
        if err != nil {
            return                          // 断开或出错：退出循环，goroutine 结束
        }
        s.route(msg)                        // 解码后投递给对应房间 / 服务
    }
}

// accept 循环
for {
    conn, _ := listener.Accept()
    go s.handleConn(conn)
}
```

- 拆包：TCP 是流，必须自定义消息边界——长度前缀最常见；协议体用 Protobuf（跨端、向前兼容）
- 网络 IO 不占用线程：等待数据的 goroutine 被 netpoller 挂起，就绪后放回调度（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] GMP）
- 心跳踢线：`conn.SetReadDeadline(now.Add(2 * heartbeat))`，读超时即断开
- 发送：每连接一个发送 goroutine + 有缓冲 channel，聚合小包后统一 flush，避免逐包 syscall

## 房间隔离：Actor 模式

```go
type Room struct {
    msgCh   chan Msg
    players map[uint64]*Player
}

func (r *Room) Run() {
    for msg := range r.msgCh {          // 房间主循环
        r.handle(msg)                   // 串行处理：房间内数据无需加锁
    }
}
```

- **每房间一个 goroutine，房间状态只被主循环访问**——把并发问题转化为消息传递，房间逻辑就是普通单线程代码
- 跨房间交互（聊天、好友、排行）通过消息转发，或交给独立的全局服务 goroutine
- 房间销毁：`close(r.msgCh)` 让主循环自然退出（生产者发送前 select done 判断房间是否已关），配合 WaitGroup 等清算完成
- goroutine 入口套 recover 兜底（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/5.Go错误处理|5.Go错误处理]]），单个房间的 panic 不应带崩整个进程

## 全局共享数据的处理

- **单 owner goroutine**：全局地图、排行榜由一个 goroutine 独占，其他 goroutine 发消息请求——无锁
- **分片锁**：大表按 key 哈希拆 N 片，每片一把锁；读多写少配 RWMutex（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go同步原语与context|Go同步原语与context]]）
- **快照替换**：只读配置用 `atomic.Value` 整体换快照，读者无锁

## 性能要点（测量驱动）

1. **减少堆分配**：消息对象用 sync.Pool 复用、预分配切片——GC 压力直接表现为帧抖动（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]]）
2. **批量写网络**：攒 buffer，每帧一次 flush
3. **零拷贝解码**：避免 []byte/string 反复转换，直接在接收缓冲上解码
4. **串行化热点**：竞态热点收敛到单 goroutine 或分片，而不是加全局大锁
5. 用 pprof/trace 定位、用基准测试建立基线后再动手（见[[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]]）

## 组件选型

| 组件 | 常用选择 |
|---|---|
| 协议 | Protobuf；网页端 WebSocket |
| 传输 | TCP + KCP（弱网加速，见[[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/帧同步实现要点\|帧同步实现要点]]） |
| 存储 | Redis（会话 / 排行）+ MySQL（账号 / 持久化） |
| 服务发现 | etcd / consul（多进程部署） |
| HTTP 面 | Gin——登录、运营、匹配 API（见[[HydraLib/Documents/Structured Notes/04.软件开发/后端开发/Gin/学习导航\|_目录]]） |

## 相关

[[HydraLib/Documents/Structured Notes/03.编程语言/Go/6.Go并发编程|6.Go并发编程]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go内存与GC|Go内存与GC]] [[HydraLib/Documents/Structured Notes/03.编程语言/Go/Go测试与性能分析|Go测试与性能分析]]
