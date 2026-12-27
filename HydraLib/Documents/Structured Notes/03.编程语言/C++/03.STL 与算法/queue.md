# queue 队列

## 核心概念

**先进先出（FIFO）**：仅允许在队尾（rear）插入（push），队头（front）删除（pop）。`std::queue` 是**容器适配器**，底层默认 `std::deque`。

需包含头文件：`<queue>`

## 常用操作

```cpp
queue<int> q;
q.push(1); q.push(2); q.push(3);   // 入队：1 2 3
int a = q.front();                 // 1（队头）
int b = q.back();                  // 3（队尾）
q.pop();                           // 弹出队头（不返回值！）
int c = q.size();                  // 2
bool bo = q.empty();               // false
```

## 要点与陷阱

- **pop() 不返回元素**——取值用 front() 再 pop()（两步分离是异常安全设计）
- front/back 对空队列是未定义行为——先判 empty()
- 没有 begin()/end()：**不可迭代**，需要遍历换 deque/list 或循环弹出
- 底层容器可换：`queue<int, list<int>>`

## 与 BFS 的标准搭配

```cpp
queue<pair<int,int>> q;
q.push({0, 0});
while (!q.empty()) {
    auto [x, y] = q.front(); q.pop();     // C++17 结构化绑定
    // 访问、标记、扩散邻居……
}
```

## 游戏关联

任务队列、AOI 事件缓冲（固定容量用循环队列更优，见[[HydraLib/Documents/Incremental Notes/算法题解/数据结构/队列/循环队列|循环队列]]）、帧同步指令缓冲。
