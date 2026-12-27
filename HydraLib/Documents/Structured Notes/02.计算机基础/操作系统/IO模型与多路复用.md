# IO模型与多路复用

服务器岗最高频的一页：select/poll/epoll 的区别必须答到实现层。

![[HydraLib/Documents/Structured Notes/02.计算机基础/操作系统/Image/IO模型对比.png|620]]

![[HydraLib/Documents/Structured Notes/02.计算机基础/操作系统/Image/select-poll-epoll对比.png|620]]

## 概念矩阵（先分清两组正交概念）

| | 阻塞 | 非阻塞 |
|---|---|---|
| **同步** | read 挂到数据就绪+拷完 | read 立即返回（EWOULDBLOCK），轮询 |
| **异步（AIO）** | — | io_submit/io_uring：内核完成**数据拷贝**后回调通知 |

- 阻塞/非阻塞看**发起调用后等不等**；同步/异步看**数据拷贝由谁做**（同步=应用自己 read，异步=内核搬完再通知）——这两句话是标准答案

## 四种 IO 模型

```
1. 阻塞 IO（BIO）：一连接一线程；简单，万级连接线程爆炸
2. 非阻塞 IO + 轮询：空转烧 CPU
3. IO 多路复用：一个线程监听一批 fd，就绪再处理（事件循环的根基）
4. 异步 IO：真·异步（Windows IOCP 成熟；Linux io_uring 终结历史欠账）
   补充：UNP 经典说法是五种——信号驱动 IO（SIGIO）也占一席：内核就绪后发信号、应用再自己读，实际很少用
```

## select / poll / epoll（必考三连）

| | select | poll | epoll |
|---|---|---|---|
| fd 上限 | 1024（fd_set 位图） | 无硬限 | 无硬限 |
| 每次调用 | **全量拷贝 fd 集到内核** | 同左（pollfd 数组） | epoll_ctl 注册一次 |
| 就绪检测 | 内核线性扫描全部 | 线性扫描 | **红黑树+就绪链表，回调挂就绪队列** |
| 返回后 | 应用再线性找就绪 fd | 同左 | 返回的就是就绪集合 |
| 复杂度 | O(n) 每次调用 | O(n) | O(1) 等待 + O(k) 处理（k=就绪数） |
| 触发模式 | LT | LT | **LT + ET** |

### epoll 两个模式（高频深挖）

```
LT（水平触发，默认）：只要缓冲区还有数据，每次 epoll_wait 都会报 → 写法宽容（没读完下次再读）
ET（边缘触发）：状态变化只报一次 → 必须循环读到 EAGAIN，配非阻塞 fd；少一次系统调用，编程更难
惊群：多进程/线程等同一 listen fd；阻塞 accept 的惊群内核早已用排他唤醒解决（只唤醒一个），
  现存的是 epoll 惊群（多个 epoll_wait 监听同一 listen fd 全被唤醒，只有一个 accept 成功）
  解法：SO_REUSEPORT（内核负载分发）/ EPOLLEXCLUSIVE（只能缓解，不能完全消除）
```

### epoll 为什么快（一句话版）

把"每次调用的全量 fd 拷贝+扫描"变成"注册时挂回调，就绪时进链表"——**用回调把 O(n) 的事件发现变成 O(1)**。

### io_uring：把"事件循环"本身也省掉（2020 后必须知道）

```
两个环形队列：SQ（提交）与 CQ（完成），用户态与内核共享内存 → 收割不必陷入内核；
  提交默认仍要 io_uring_enter()，开 SQPOLL 后才完全零系统调用
关键能力：
  · 批量提交（一次 syscall 提交 N 个 SQE；示例：5000 个 socket 操作只用 23 次系统调用）
  · 注册缓冲/注册 fd（免去每次 pin 页与建 DMA 映射）
  · multishot recv（一次提交多次完成）、poll 模式（IOPOLL）、内核轮询线程（SQPOLL）
实测量级（单条 TCP 流，1.5KB MTU）：常规 send 61.6 Gbps vs io_uring 零拷贝发送 114 Gbps；9KB MTU 时 67.8 vs 187 Gbps
选型结论（重要，别答成"io_uring 全面更好"）：
  · io_uring 赢在高并发长连接、批量 IO、低尾延迟（注册成本可摊薄）
  · 短连接（<100µs）epoll 反赢 10~30%（注册/初始化成本摊不掉）
  · 只把 epoll 代码原样换成 io_uring 不会有收益，必须重构成批量 + multishot + 注册缓冲
  · 老内核/跨平台/要 strace 调试的场景，epoll 仍是务实选择
```

## Reactor 模式（网络框架的骨架）

```
事件循环：epoll_wait → 分发就绪事件 → 各连接的回调（读/写/关）
单 Reactor 单线程：redis 6.0 前（快因为内存操作+单线程无锁）
单 Reactor 多工作线程：IO 一个线程，计算丢线程池（游戏网关常用）
主从 Reactor：mainLoop 只管 accept，subLoop 管连接 IO（muduo/netty 模式）
```

## 游戏服务器视角

```
网关/战斗服：epoll 事件循环 + 每连接读写缓冲（粘包/拆包处理，见 [[网络同步基础]]）
IO 线程与逻辑线程分离：IO 线程只收发包，消息投递逻辑线程队列（见 [[事件系统与消息机制]] 跨线程）
io_uring：真异步文件+网络，提交/完成两个环形队列——新项目值得关注的 Linux 特性
```

## 面试高频

- select/poll/epoll 区别？（fd 上限/拷贝/扫描/触发模式——按行背表）
- epoll 的 LT 和 ET 区别？ET 为什么必须配非阻塞？
- 惊群是什么？怎么解？
- 异步 IO 与多路复用的本质区别？（数据拷贝谁做）
- io_uring 与 epoll 怎么选？（长连接/批量 vs 短连接/可调试；要重构才能拿到收益）
- 游戏网关为什么 IO/逻辑线程分离？

## 延伸

- 零拷贝与内核旁路：[[HydraLib/Documents/Structured Notes/02.计算机基础/操作系统/零拷贝与高性能IO|零拷贝与高性能IO]]
- 页缓存与磁盘 IO：[[HydraLib/Documents/Structured Notes/02.计算机基础/操作系统/文件系统|文件系统]] / [[HydraLib/Documents/Structured Notes/02.计算机基础/操作系统/磁盘调度与存储硬件|磁盘调度与存储硬件]]
- 服务器架构：[[HydraLib/Documents/Structured Notes/06.游戏开发/联网与同步/网络同步基础|网络同步基础]]（AI自动化）
- 事件分发思想同源：[[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/事件系统与消息机制|事件系统与消息机制]]（游戏引擎开发）
