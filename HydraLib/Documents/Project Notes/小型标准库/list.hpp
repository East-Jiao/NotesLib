// ============================================================================
// list.hpp —— std::list 的教学版重写（双向循环链表 + 哨兵头节点，与真实源码一致）
//
// 对照真实源码：
//   libstdc++ (GCC/MinGW，你本机): bits/stl_list.h + bits/list.tcc
//       _List_node_base（只有 next/prev）/ _List_node（多一块数据缓冲）
//       / _List_iterator / _List_base（哨兵在这里初始化成自环）
//   MSVC (Visual Studio): include/list 单文件（_List_node / _Myhead 哨兵）
//
// 和你用智能指针写的链表最关键的差异：
//   1. 节点不用 shared_ptr/unique_ptr，而是 allocator 分配 + 手动构造/析构：
//      - list 的契约是"插入/删除不使迭代器失效（被删元素除外）"→ 节点必须
//        各自独立、地址稳定
//      - 每个节点挂一个 shared_ptr 控制块又贵又改变所有权语义（list 要独占）；
//        unique_ptr 链则让"摘下一个节点"变成所有权交接，splice 这种 O(1)
//        整段搬移根本没法做
//   2. 【哨兵头节点】：一个不存数据的 NodeBase 就嵌在 list 对象里，
//      首尾相连成环。空链表时 prev=next=自身。于是：
//        - insert/erase 永远不用判空、不用单独改 head 指针（你写的版本八成有）
//        - end() 是 O(1)，begin() = 哨兵的 next
//   3. 节点数据用"对齐字节缓冲"而不是 T data; 成员：
//      分配节点时只拿内存，T 由 construct 按需构造 —— 不要求 T 可默认构造，
//      也不会"构造两次"（这是 libstdc++ __aligned_membuf 的手法）
// ============================================================================

#pragma once
#include <cstddef>
#include <new>             // std::launder
#include <memory>          // allocator_traits, rebind_alloc
#include <algorithm>       // std::lexicographical_compare
#include <utility>         // move, forward, swap
#include <iterator>        // bidirectional_iterator_tag, input_iterator
#include <type_traits>     // conditional_t, enable_if_t
#include <initializer_list>

namespace mystd {

template <class T, class Allocator = std::allocator<T>>
class list {
    // ---------- 节点：两层结构，真实源码同款 ----------
    struct NodeBase {                    // 只负责链接（哨兵就是它，不占数据的钱）
        NodeBase* prev = nullptr;
        NodeBase* next = nullptr;
    };
    struct Node : NodeBase {             // 数据节点 = 链接指针 + 一块 T 大小的缓冲
        alignas(T) std::byte storage[sizeof(T)];   // C++17 std::byte：这是字节不是字符
        T* val() noexcept { return std::launder(reinterpret_cast<T*>(storage)); }
    };

    using traits      = std::allocator_traits<Allocator>;
    using NodeAlloc   = typename traits::template rebind_alloc<Node>;  // 把<T>分配器改绑成<Node>
    using node_traits = std::allocator_traits<NodeAlloc>;

public:
    using value_type      = T;
    using size_type       = std::size_t;
    using reference       = T&;
    using const_reference = const T&;

private:
    // ---------- 成员 ----------
    NodeBase  node_;                      // 哨兵头节点：堆上没有它，它就在 list 对象里
    size_type size_ = 0;                  // C++11起 size() O(1)；C++11前是 O(n) 数一遍！
    [[no_unique_address]] Allocator alloc_;

public:
    // ---------- 迭代器：包一个 NodeBase*，真实源码同款 ----------
    template <bool IsConst>
    class _Iterator {
    public:
        using iterator_category = std::bidirectional_iterator_tag;  // 只支持 ++/--，无 +n
        using value_type        = T;
        using difference_type   = std::ptrdiff_t;
        using pointer   = std::conditional_t<IsConst, const T*, T*>;
        using reference = std::conditional_t<IsConst, const T&, T&>;

        NodeBase* node_ = nullptr;      // 指向"链接层"；解引用时才下转成 Node

        explicit _Iterator(NodeBase* n) noexcept : node_(n) {}
        // iterator → const_iterator 允许，反向禁止（真实源码同款约束）
        template <bool WasConst, class = std::enable_if_t<IsConst && !WasConst>>
        _Iterator(const _Iterator<WasConst>& other) noexcept : node_(other.node_) {}

        reference operator*()  const { return *static_cast<Node*>(node_)->val(); }
        pointer   operator->() const { return static_cast<Node*>(node_)->val(); }

        _Iterator& operator++()    { node_ = node_->next; return *this; }   // ++it：跳下一个链接
        _Iterator  operator++(int) { auto t = *this; ++*this; return t; }
        _Iterator& operator--()    { node_ = node_->prev; return *this; }
        _Iterator  operator--(int) { auto t = *this; --*this; return t; }

        bool operator==(const _Iterator& rhs) const noexcept { return node_ == rhs.node_; }
        bool operator!=(const _Iterator& rhs) const noexcept { return node_ != rhs.node_; }
    };
    using iterator       = _Iterator<false>;
    using const_iterator = _Iterator<true>;

    // ================= 构造 / 析构 =================

    list() noexcept { _M_init(); }

    list(std::initializer_list<T> il) { _M_init(); for (const T& v : il) push_back(v); }

    template <class It> requires std::input_iterator<It>
    list(It first, It last) { _M_init(); for (; first != last; ++first) push_back(*first); }

    // 真实源码还会拷贝 other 的分配器；std::allocator 下行为一致，从简
    list(const list& other) { _M_init(); for (const T& v : other) push_back(v); }

    // 移动构造：整个链 O(1) 摘过来（就是 splice！），other 变成空环
    list(list&& other) noexcept { _M_init(); splice(end(), other); }

    // 赋值同样 copy-and-swap：左值拷贝、右值移动，一个函数通吃
    list& operator=(list other) noexcept { swap(other); return *this; }
    list& operator=(std::initializer_list<T> il) {
        list tmp(il); swap(tmp); return *this;
    }

    ~list() { clear(); }

    // ================= 容量 / 访问 =================

    bool      empty() const noexcept { return node_.next == &node_; }  // 自环 = 空
    size_type size()  const noexcept { return size_; }

    reference       front()       { return *begin(); }
    const_reference front() const { return *begin(); }
    reference       back()        { return *--end(); }   // 哨兵的前一个 = 尾节点
    const_reference back()  const { return *--end(); }

    // ================= 迭代器 =================
    // 注意 end() 就是哨兵 —— 链表遍历的终止条件是 it == end()，
    // 循环链表结构让"到达结尾"和"回到起点"是同一个判断

    iterator       begin()         noexcept { return iterator(node_.next); }
    iterator       end()           noexcept { return iterator(&node_); }
    const_iterator begin()  const  noexcept { return const_iterator(node_.next); }
    const_iterator end()    const  noexcept { return const_iterator(const_cast<NodeBase*>(&node_)); }
    const_iterator cbegin() const  noexcept { return begin(); }
    const_iterator cend()   const  noexcept { return end(); }

    // ================= 修改 =================

    // 核心三件套：分配+构造节点 → 钩入链 → 摘除+回收。insert/push 全是它的皮
    template <class... Args>
    iterator emplace(const_iterator pos, Args&&... args) {
        Node* n = _M_create_node(std::forward<Args>(args)...);
        _M_hook(pos.node_, n);            // 挂到 pos 之前：四条指针，O(1)
        ++size_;
        return iterator(n);
    }
    iterator insert(const_iterator pos, const T& v) { return emplace(pos, v); }
    iterator insert(const_iterator pos, T&& v)      { return emplace(pos, std::move(v)); }

    iterator erase(const_iterator pos) {
        NodeBase* n    = pos.node_;
        NodeBase* next = n->next;         // 先记住下一个（unhook 不动 n 自己的指针）
        _M_unhook(n);                     // 前后节点直接互连，链不断
        NodeAlloc na(alloc_);
        Node* node = static_cast<Node*>(n);
        node_traits::destroy(na, node->val());   // 第一步：析构 T
        node_traits::deallocate(na, node, 1);    // 第二步：还节点内存 —— 又是"两步释放"
        --size_;
        return iterator(next);
    }

    void push_back(const T& v)  { emplace(end(), v); }
    void push_back(T&& v)       { emplace(end(), std::move(v)); }
    void push_front(const T& v) { emplace(begin(), v); }   // 有哨兵：头插和尾插一样简单
    void push_front(T&& v)      { emplace(begin(), std::move(v)); }

    template <class... Args>
    reference emplace_back(Args&&... args)  { return *emplace(end(), std::forward<Args>(args)...); }
    template <class... Args>
    reference emplace_front(Args&&... args) { return *emplace(begin(), std::forward<Args>(args)...); }

    void pop_back()  { erase(--end()); }   // 全部复用 erase，没有任何特判
    void pop_front() { erase(begin()); }   // —— 这就是哨兵的威力

    // 逐个回收节点，最后把哨兵复位成空环
    void clear() noexcept {
        NodeBase* p = node_.next;
        while (p != &node_) {
            Node* n = static_cast<Node*>(p);
            p = p->next;
            NodeAlloc na(alloc_);
            node_traits::destroy(na, n->val());
            node_traits::deallocate(na, n, 1);
        }
        node_.next = node_.prev = &node_;
        size_ = 0;
    }

    // 链表的招牌操作：把 other 整条链搬到 pos 前，O(1) —— 只改三对指针，
    // 不分配、不拷贝、不移动任何节点。vector 永远做不到
    void splice(const_iterator pos, list& other) {
        if (this == &other || other.empty()) return;   // 搬自己/搬空链：无事发生
        _M_transfer(pos.node_, other.node_.next, &other.node_);
        size_ += other.size_;
        other.size_ = 0;
    }

    void remove(const T& v) { remove_if([&](const T& x) { return x == v; }); }

    template <class Pred>
    void remove_if(Pred pred) {
        for (auto it = begin(); it != end(); )
            pred(*it) ? it = erase(it) : ++it;
    }

    // swap：交换哨兵后要把两端节点的指针重新指到新哨兵上 ——
    // 因为节点存的是哨兵的【地址】，不能只换值。真实源码 _List_node_base::swap 同款
    void swap(list& other) noexcept {
        _M_swap(node_, other.node_);
        std::swap(size_, other.size_);
    }

    // ================= 比较（真实源码同款，O(n)） =================
    // 容器适配器（queue等）的比较委托给这些
    friend bool operator==(const list& a, const list& b) {
        if (a.size_ != b.size_) return false;
        for (auto ia = a.begin(), ib = b.begin(); ia != a.end(); ++ia, ++ib)
            if (!(*ia == *ib)) return false;
        return true;
    }
    friend bool operator<(const list& a, const list& b) {      // 字典序
        return std::lexicographical_compare(a.begin(), a.end(), b.begin(), b.end());
    }
    friend bool operator!=(const list& a, const list& b) { return !(a == b); }
    friend bool operator> (const list& a, const list& b) { return b < a; }
    friend bool operator<=(const list& a, const list& b) { return !(b < a); }
    friend bool operator>=(const list& a, const list& b) { return !(a < b); }

private:
    void _M_init() noexcept { node_.next = node_.prev = &node_; }   // 建立空环

    // ---------- 分配节点（allocate + construct 两步，构造失败要还内存） ----------
    template <class... Args>
    Node* _M_create_node(Args&&... args) {
        NodeAlloc na(alloc_);
        Node* n = node_traits::allocate(na, 1);                 // 1) 一块 Node 大小的裸内存
        try {
            node_traits::construct(na, n->val(), std::forward<Args>(args)...);  // 2) 缓冲里构造T
        } catch (...) {
            node_traits::deallocate(na, n, 1);                  // 3) T 构造抛异常 → 还内存
            throw;
        }
        return n;
    }

    // ---------- 链接操作（libstdc++ _List_node_base 的三个静态函数同款） ----------

    static void _M_hook(NodeBase* pos, NodeBase* n) noexcept {  // 把 n 挂到 pos 之前
        n->next        = pos;
        n->prev        = pos->prev;
        pos->prev->next = n;
        pos->prev       = n;
    }

    static void _M_unhook(NodeBase* n) noexcept {               // 把 n 从链上摘下
        n->prev->next = n->next;
        n->next->prev = n->prev;
    }

    // 把 [first, last) 整段从原链摘出、插到 pos 之前（splice 的地基）
    static void _M_transfer(NodeBase* pos, NodeBase* first, NodeBase* last) noexcept {
        if (pos == last) return;                    // 搬到原位置：无事发生
        NodeBase* tmp = pos->prev;
        last->prev->next  = pos;                    // 段尾接上 pos
        first->prev->next = last;                   // 原链缺口缝合
        pos->prev->next   = first;                  // pos 前面接上段头
        pos->prev         = last->prev;             // pos 的 prev 改认段尾
        last->prev        = first->prev;            // 段头改认原链缺口
        first->prev       = tmp;                    // 段头改认 pos 的旧 prev
    }

    // 交换两个哨兵：四象限（双空/双非空/单空）+ 把两端节点重新指到新哨兵
    static void _M_swap(NodeBase& x, NodeBase& y) noexcept {
        if (&x == &y) return;
        if (x.next != &x) {                         // x 非空
            if (y.next != &y) {                     //   y 也非空：换链接 + 重认哨兵
                std::swap(x.next, y.next);
                std::swap(x.prev, y.prev);
                x.next->prev = &x;  x.prev->next = &x;
                y.next->prev = &y;  y.prev->next = &y;
            } else {                                //   y 空：x 的整链搬给 y
                y.next = x.next;  y.prev = x.prev;
                y.next->prev = &y;  y.prev->next = &y;
                x.next = x.prev = &x;
            }
        } else if (y.next != &y) {                  // x 空、y 非空：对称
            x.next = y.next;  x.prev = y.prev;
            x.next->prev = &x;  x.prev->next = &x;
            y.next = y.prev = &y;
        }                                           // 都空：本来就自环，无事发生
    }
};

// 为什么 sort/merge/unique/reverse 是 list 的【成员函数】而不是 <algorithm> 里的？
// 因为 std::sort 需要随机访问迭代器（it + n），list 只有双向迭代器；
// list::sort 是"归并排序 + splice 搬节点"，见 bits/stl_list.h 的 list::sort

} // namespace mystd

/*
// 用法示例：接口与 std::list 一致
#include "list.hpp"
#include <cstdio>
#include <string>

int main() {
    mystd::list<std::string> l;
    l.push_back("b");           // b
    l.push_front("a");          // a b
    l.emplace_back("c");        // a b c
    l.insert(l.begin(), "-");   // - a b c
    l.erase(l.begin());         // a b c
    for (const auto& s : l) printf("%s ", s.c_str());
    printf("\nsize=%zu front=%s back=%s\n", l.size(), l.front().c_str(), l.back().c_str());

    mystd::list<int> x{1, 2, 3}, y{10, 20, 30};
    x.splice(x.end(), y);       // O(1) 整条链搬移，不碰任何节点内存
    for (int v : x) printf("%d ", v);   // 1 2 3 10 20 30
    printf(" y.empty=%d\n", (int)y.empty());
}
*/
