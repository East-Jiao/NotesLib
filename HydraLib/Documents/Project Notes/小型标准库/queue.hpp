// ============================================================================
// queue.hpp —— std::queue 的教学版重写：容器适配器（FIFO 队列）
//
// 对照真实源码：
//   libstdc++ (GCC/MinGW，你本机): bits/stl_queue.h   —— 和 stl_stack.h 一样短
//   MSVC (Visual Studio):          include/queue
//
// 和 stack 的唯一结构差异：出口在另一端 ——
//   push  → c.push_back()  （队尾进）
//   pop   → c.pop_front()  （队头出）   ← 就这一行决定了底层容器的门槛：
//                                            vector 没有 O(1) 的 pop_front，
//                                            所以 queue 不能默认用 vector！
//   front → c.front()      （看队头）
//   back  → c.back()       （看队尾，标准库也提供）
//
// 为什么标准默认 deque？
//   deque 两端 push/pop 都是稳定 O(1)，正好卡在"队列"的形状上。
//   本教学包没实现 deque，默认用 mystd::list（push_back/pop_front 都是
//   O(1)，语义完全正确）；换成 std::deque 即为标准行为。
//   —— 对比你的链表作业：queue 没有"遍历/找中间"的需求，
//      所以哪怕 list 迭代器只能 ++/-- 也完全够用
//
// 同 stack：没有迭代器是特性不是缺陷；front()/pop() 分开是异常安全
// ============================================================================

#pragma once
#include "list.hpp"        // 默认底层容器（标准库默认是 std::deque）
#include <utility>

namespace mystd {

template <class T, class Container = list<T>>
class queue {
protected:
    Container c;           // 唯一成员（标准强制 protected）

public:
    using container_type = Container;
    using value_type      = typename Container::value_type;
    using size_type       = typename Container::size_type;
    using reference       = typename Container::reference;
    using const_reference = typename Container::const_reference;

    queue() = default;

    explicit queue(const Container& cont) : c(cont) {}
    explicit queue(Container&& cont) : c(std::move(cont)) {}

    queue(const queue&) = default;
    queue(queue&&) = default;
    queue& operator=(const queue&) = default;
    queue& operator=(queue&&) = default;

    bool      empty() const { return c.empty(); }
    size_type size()  const { return c.size(); }

    reference       front()       { return c.front(); }   // 队头：下一个出队的
    const_reference front() const { return c.front(); }
    reference       back()        { return c.back(); }    // 队尾：最后进队的
    const_reference back()  const { return c.back(); }

    void push(const T& v) { c.push_back(v); }                // 队尾进
    void push(T&& v)      { c.push_back(std::move(v)); }

    template <class... Args>
    decltype(auto) emplace(Args&&... args) {
        return c.emplace_back(std::forward<Args>(args)...);
    }

    void pop() { c.pop_front(); }                            // 队头出（对空队列 pop 是 UB）

    void swap(queue& other) noexcept { c.swap(other.c); }

    // 六种比较：底层容器字典序（= 从队头到队尾逐元素比）
    friend bool operator==(const queue& a, const queue& b) { return a.c == b.c; }
    friend bool operator< (const queue& a, const queue& b) { return a.c <  b.c; }
    friend bool operator!=(const queue& a, const queue& b) { return !(a == b); }
    friend bool operator> (const queue& a, const queue& b) { return b < a; }
    friend bool operator<=(const queue& a, const queue& b) { return !(b < a); }
    friend bool operator>=(const queue& a, const queue& b) { return !(a < b); }
};

// CTAD 推导指引（真实源码同款）
template <class Container>
queue(Container) -> queue<typename Container::value_type, Container>;

} // namespace mystd

/*
// 用法示例：接口与 std::queue 一致
#include "queue.hpp"
#include <cstdio>

int main() {
    mystd::queue<int> q;
    q.push(1); q.push(2); q.emplace(3);   // 队列：1 2 3
    printf("%d %d %zu\n", q.front(), q.back(), q.size());  // 1 3 3
    q.pop();                              // 出队 1
    printf("%d\n", q.front());            // 2

    mystd::list<int> base{4, 5};
    mystd::queue t(base);                 // CTAD：queue<int, list<int>>
    printf("%d %d\n", t.front(), t.back());  // 4 5
}
*/
