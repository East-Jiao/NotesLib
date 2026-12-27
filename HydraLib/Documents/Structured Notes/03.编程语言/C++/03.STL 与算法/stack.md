# stack 栈

## 核心概念

**后进先出（LIFO）**：只在栈顶（top）插入（push）与删除（pop）。`std::stack` 是容器适配器，底层默认 `std::deque`。

需包含头文件：`<stack>`

## 常用操作

```cpp
stack<int> s;
s.push(1); s.push(2); s.push(3);   // 入栈：1 2 3（3 在顶）
int a = s.top();                   // 3（栈顶，不弹出）
s.pop();                           // 弹出栈顶（不返回值！）
int c = s.size();                  // 2
bool bo = s.empty();               // false
```

## 要点与陷阱

- **pop() 不返回元素**——取值用 top() 再 pop()（与 queue 同款异常安全设计）
- 对空栈调 top() 未定义——先判 empty()
- 不可迭代；底层可换 `stack<int, vector<int>>`

## 经典应用（笔试高频）

| 场景 | 栈的角色 |
|---|---|
| 括号匹配 | 左括号入栈，右括号配对出栈 |
| 表达式求值 | 操作数栈+运算符栈（见[[HydraLib/Documents/Incremental Notes/算法题解/数据结构/栈/表达式求值\|表达式求值]]） |
| 单调栈 | 下一个更大元素、柱状图最大矩形（见[[HydraLib/Documents/Incremental Notes/算法题解/数据结构/栈/单调栈\|单调栈]]） |
| DFS 迭代版 | 手工栈替代递归调用栈 |
| 撤销操作（Undo） | 操作历史后进先出回滚 |

## 游戏关联

技能打断栈（后打断先恢复）、UI 面板层级（后开先关）、帧同步指令回滚（rollback 用历史栈）。
