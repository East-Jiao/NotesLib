// ============================================================================
// stack.hpp —— std::stack 的教学版重写：容器适配器（container adapter）
//
// 对照真实源码（这两个文件是全套源码里最好读的）：
//   libstdc++ (GCC/MinGW，你本机): bits/stl_stack.h   —— 几百行，几乎全是一行委托
//   MSVC (Visual Studio):          include/stack
//
// 最重要的认知：stack 不是新数据结构，而是【行为契约】。
// 它把一个已有容器包起来，只暴露 LIFO（后进先出）的几个动作：
//   - 没有迭代器、不能看中间、不能从中间删 —— "限制你能做什么"正是接口的价值
//   - 所有复杂度 = 底层容器的复杂度，适配器自己一个字节都不管
//
// 结构一览（真实源码同款）：
//   template <class T, class Container = std::deque<T>>
//   protected: Container c;   ← 全类唯一的成员！标准规定它必须 protected，
//                                就是为了让派生类能拿到底层容器做扩展
//
// 为什么标准默认 deque 而不是 vector？
//   vector 的 push_back 是"均摊 O(1)"，扩容瞬间要整块搬家（单次 O(n)）；
//   deque 两端操作是稳定的 O(1)，性能曲线平。本教学包没实现 deque，
//   默认换成 mystd::vector（对 stack 完全够用，缓存还更友好）——
//   适配器逻辑与容器无关，传 mystd::list 当底层也照样能跑。
//
// 细节：top() 和 pop() 为什么分开？
//   std::pop 本可以"取出并删除"，但删除可能抛异常，值就丢了；
//   拆成"top 取 + pop 删"后，取值失败元素还在 —— 异常安全的标准手法
// ============================================================================

#pragma once
#include "vector.hpp"      // 默认底层容器（标准库默认是 std::deque）
#include <utility>         // std::move, std::forward, std::swap

namespace mystd {

template <class T, class Container = vector<T>>
class stack {
protected:
    Container c;           // 唯一成员（标准强制 protected：派生类可访问底层容器）

public:
    using container_type = Container;
    using value_type      = typename Container::value_type;
    using size_type       = typename Container::size_type;
    using reference       = typename Container::reference;
    using const_reference = typename Container::const_reference;

    stack() = default;

    // 从现成容器构造：explicit 防止 vector 被隐式当成 stack 用
    explicit stack(const Container& cont) : c(cont) {}
    explicit stack(Container&& cont) : c(std::move(cont)) {}
    // （标准还有分配器扩展构造和 C++23 的 from_range 构造，从简略去）

    // 拷贝/移动构造与赋值：编译器逐成员生成的就是对的
    // —— 真实源码手写只是 C++98 时代没有 =default
    stack(const stack&) = default;
    stack(stack&&) = default;
    stack& operator=(const stack&) = default;
    stack& operator=(stack&&) = default;

    bool      empty() const { return c.empty(); }
    size_type size()  const { return c.size(); }

    reference       top()       { return c.back(); }    // 栈顶 = 底层容器的尾
    const_reference top() const { return c.back(); }

    void push(const T& v) { c.push_back(v); }
    void push(T&& v)      { c.push_back(std::move(v)); }

    // 原地构造入栈；C++17 起标准要求返回 decltype(auto)
    template <class... Args>
    decltype(auto) emplace(Args&&... args) {
        return c.emplace_back(std::forward<Args>(args)...);
    }

    void pop() { c.pop_back(); }     // 只删不取；取值用 top()（对空栈 pop 是 UB，同 std）

    void swap(stack& other) noexcept { c.swap(other.c); }

    // 六种比较：按底层容器字典序（= 从栈底到栈顶逐元素比）
    friend bool operator==(const stack& a, const stack& b) { return a.c == b.c; }
    friend bool operator< (const stack& a, const stack& b) { return a.c <  b.c; }
    friend bool operator!=(const stack& a, const stack& b) { return !(a == b); }
    friend bool operator> (const stack& a, const stack& b) { return b < a; }
    friend bool operator<=(const stack& a, const stack& b) { return !(b < a); }
    friend bool operator>=(const stack& a, const stack& b) { return !(a < b); }
};

// CTAD 推导指引（真实源码同款）：从底层容器反推 T 和 Container
// mystd::stack s(std::vector<int>{1,2})  →  stack<int, vector<int>>
template <class Container>
stack(Container) -> stack<typename Container::value_type, Container>;

} // namespace mystd

/*
// 用法示例：接口与 std::stack 一致
#include "stack.hpp"
#include <cstdio>

int main() {
    mystd::stack<int> s;
    s.push(1); s.push(2); s.emplace(3);   // 入栈：1 2 3（3是栈顶）
    printf("%zu\n", s.size());            // 3
    s.pop();                              // 只弹不取
    printf("%d\n", s.top());              // 2

    mystd::vector<int> base{5, 6, 7};
    mystd::stack t(base);                 // CTAD：从容器推出 stack<int, vector<int>>
    printf("%d\n", t.top());              // 7（vector 的尾部当栈顶）
}
*/
