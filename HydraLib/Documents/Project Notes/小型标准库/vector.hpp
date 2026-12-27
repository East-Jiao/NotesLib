// ============================================================================
// vector.hpp —— std::vector 的教学版重写（结构与真实源码一致，函数名对应真实符号）
//
// 对照真实源码：
//   libstdc++ (GCC/MinGW，你本机): bits/stl_vector.h + bits/vector.tcc
//       三个成员叫 _M_start / _M_finish / _M_end_of_storage
//   MSVC (Visual Studio): include/vector 单文件（最易读）
//       三个成员叫 _Myfirst / _Mylast / _Myend
//
// 和你用智能指针写的顺序表最关键的差异：
//   1. std::vector 不用 unique_ptr<T[]>，而是"分配器 + 裸指针"分两步管理：
//        allocate 只给一块【没有对象】的裸内存
//        construct 在指定位置上构造一个对象（placement new）
//        destroy  只析构对象；deallocate 只归还内存
//      unique_ptr 一步到位"构造+绑定+析构"，做不到这种细粒度控制：
//      扩容时要"先把新内存准备好、逐个搬元素、最后才放旧内存"（强异常安全），
//      还要支持换成内存池分配器（allocate/destroy 打到池上）
//   2. size 和 capacity 都是 O(1) —— 不存数字，靠三个指针相减
//   3. 扩容增长：GCC 是 2 倍，MSVC 约 1.5 倍（折中 reuse 内存碎片）
// ============================================================================

#pragma once
#include <cstddef>
#include <memory>            // std::allocator, std::allocator_traits
#include <stdexcept>         // std::out_of_range
#include <algorithm>         // std::move(区间移动), std::swap
#include <utility>           // std::move, std::forward, std::move_if_noexcept
#include <iterator>          // std::forward_iterator, std::distance
#include <initializer_list>

namespace mystd {

template <class T, class Allocator = std::allocator<T>>
class vector {
    using traits = std::allocator_traits<Allocator>;   // 分配器的统一入口

    // ---- 核心成员：三个裸指针（真实源码同款） ----
    T*     start_  = nullptr;   // 内存块开头
    T*     finish_ = nullptr;   // 最后一个已构造元素的下一位置 → size = finish_ - start_
    T*     end_    = nullptr;   // 内存块结尾               → capacity = end_ - start_

    [[no_unique_address]] Allocator alloc_;   // std::allocator 是空类，属性让它不占空间

public:
    using value_type      = T;
    using allocator_type  = Allocator;
    using size_type       = std::size_t;
    using reference       = T&;
    using const_reference = const T&;
    using iterator        = T*;          // 真实源码包一层 __normal_iterator（debug防越界），
    using const_iterator  = const T*;    // 这里直接用裸指针，结构完全同构

private:
    // ---------- 未初始化内存小工具（真实源码在 bits/stl_uninitialized.h） ----------

    void _M_destroy_range(T* first, T* last) noexcept {   // 只析构对象，不还内存
        for (; first != last; ++first) traits::destroy(alloc_, first);
    }
    void _M_deallocate() noexcept {                       // 只还内存，不管对象
        if (start_) traits::deallocate(alloc_, start_, static_cast<size_type>(end_ - start_));
    }

public:
    // ================= 构造 / 析构 =================

    vector() = default;    // 三个指针全 nullptr：空 vector 不占一字节堆内存

    explicit vector(size_type n) { _M_fill_init(n, T()); }
    vector(size_type n, const T& value) { _M_fill_init(n, value); }

    vector(std::initializer_list<T> il) : vector(il.begin(), il.end()) {}

    // 迭代器区间构造。requires 排除 vector(5, 10) 被误认成两个迭代器
    // —— 真实源码用 enable_if 做同一件事（C++17前），即笔记09的"SFINAE替身"
    template <class It> requires std::forward_iterator<It>
    vector(It first, It last) { _M_range_init(first, last); }

    vector(const vector& other)
        : alloc_(traits::select_on_container_copy_construction(other.alloc_)) {
        _M_range_init(other.start_, other.finish_);
    }

    // 移动构造：偷三个指针，O(1)。noexcept 是 vector 内部扩容敢用移动的前提（见笔记02）
    vector(vector&& other) noexcept
        : start_(other.start_), finish_(other.finish_), end_(other.end_),
          alloc_(std::move(other.alloc_)) {
        other.start_ = other.finish_ = other.end_ = nullptr;
    }

    // 赋值用 copy-and-swap 惯用法：传值进来（左值拷贝/右值移动），
    // swap 换指针，旧内存随形参析构 —— 强异常安全，不用管自赋值
    vector& operator=(vector other) noexcept {
        swap(other);
        return *this;
    }
    vector& operator=(std::initializer_list<T> il) {
        vector tmp(il); swap(tmp); return *this;
    }

    ~vector() {
        clear();           // 第一步：析构所有已构造的对象
        _M_deallocate();   // 第二步：归还内存 —— "两步释放"，unique_ptr 给不了这个自由度
    }

    // ================= 容量 =================

    size_type size() const noexcept     { return static_cast<size_type>(finish_ - start_); }
    size_type capacity() const noexcept { return static_cast<size_type>(end_ - start_); }
    bool      empty() const noexcept    { return start_ == finish_; }

    // 只分配内存、不构造对象，size 不变 —— reserve 与 resize 的本质区别
    void reserve(size_type new_cap) {
        if (new_cap > capacity()) _M_reallocate(new_cap);
    }
    void shrink_to_fit() {
        if (empty()) { _M_deallocate(); start_ = finish_ = end_ = nullptr; return; }
        if (size() < capacity()) _M_reallocate(size());
    }

    // ================= 访问 =================

    reference       operator[](size_type i)       noexcept { return start_[i]; }
    const_reference operator[](size_type i) const noexcept { return start_[i]; }
    // 真实源码在 debug 模式给 operator[] 加断言（MSVC 的 _STL_ASSERT），release 零开销

    reference at(size_type i) {
        if (i >= size()) throw std::out_of_range("vector::at");
        return start_[i];
    }
    const_reference at(size_type i) const {
        if (i >= size()) throw std::out_of_range("vector::at");
        return start_[i];
    }

    reference       front()       { return *start_; }
    reference       back()        { return *(finish_ - 1); }
    const_reference front() const { return *start_; }
    const_reference back()  const { return *(finish_ - 1); }

    // ================= 迭代器 =================
    // 连续内存 → 指针就是迭代器；真实源码还有 reverse_iterator 包装

    iterator       begin()         noexcept { return start_; }
    iterator       end()           noexcept { return finish_; }
    const_iterator begin()  const  noexcept { return start_; }
    const_iterator end()    const  noexcept { return finish_; }
    const_iterator cbegin() const  noexcept { return start_; }
    const_iterator cend()   const  noexcept { return finish_; }

    // ================= 修改 =================

    void push_back(const T& v) { emplace_back(v); }                 // 真实源码也这样复用
    void push_back(T&& v)      { emplace_back(std::move(v)); }

    // 原地构造：省掉中间临时对象
    template <class... Args>
    reference emplace_back(Args&&... args) {
        if (finish_ != end_) {                       // 有空位：原地构造，O(1)
            traits::construct(alloc_, finish_, std::forward<Args>(args)...);
            ++finish_;
        } else {
            _M_realloc_insert(finish_, std::forward<Args>(args)...);   // 满了：扩容版插入
        }
        return *(finish_ - 1);
    }

    void pop_back() noexcept {          // 只析构对象，内存不还（capacity 不变）
        --finish_;
        traits::destroy(alloc_, finish_);
    }

    // 在 pos 前插入一个元素，返回新元素位置
    iterator insert(const_iterator pos, const T& v) {
        if (finish_ != end_) {                       // 有空位：整体右移一格
            T* p = const_cast<T*>(pos);              // 真实源码经 _M_get_iter 转换，目的相同
            if (p == finish_) {                      // 尾插退化为 push_back
                traits::construct(alloc_, finish_, v);
                ++finish_;
            } else {
                traits::construct(alloc_, finish_, std::move(*(finish_ - 1)));  // 先补一个尾巴
                ++finish_;
                for (T* q = finish_ - 1; q != p; --q)     // [pos, finish_-1) 逐个右移
                    *q = std::move(*(q - 1));
                *p = v;                               // 最后才写 pos：中途抛异常原数据不丢
            }
            return p;
        }
        const size_type idx = static_cast<size_type>(pos - start_);  // 先记下标：扩容后start_会换
        _M_realloc_insert(pos, v);                   // 满了：扩容重摆
        return begin() + idx;
    }

    // 删除 pos 处元素：[pos+1, finish_) 左移一格，再析构最后一个
    iterator erase(const_iterator pos) {
        T* p = const_cast<T*>(pos);
        std::move(p + 1, finish_, p);    // 区间左移（对已构造对象是移动赋值）
        --finish_;
        traits::destroy(alloc_, finish_);
        return p;
    }

    // 只析构对象、不还内存：这就是"clear 之后 capacity 不变"的原因
    void clear() noexcept { _M_destroy_range(start_, finish_); finish_ = start_; }

    void resize(size_type n) { resize(n, T()); }
    void resize(size_type n, const T& v) {
        if (n < size()) {                            // 变小：析构多余的
            _M_destroy_range(start_ + n, finish_);
            finish_ = start_ + n;
        } else if (n > size()) {
            if (n > capacity()) reserve(n);          // 变大且超容量：先扩
            for (; finish_ != start_ + n; ++finish_)
                traits::construct(alloc_, finish_, v);
        }
    }

    void swap(vector& other) noexcept {
        std::swap(start_,  other.start_);
        std::swap(finish_, other.finish_);
        std::swap(end_,    other.end_);
        // 真实源码还有"分配器是否传播"的逻辑（POCMA），std::allocator 下可无视
    }

    // ================= 比较（真实源码同款） =================
    // 逐元素相等 + 字典序；容器适配器（stack等）的比较就委托给这些
    friend bool operator==(const vector& a, const vector& b) {
        if (a.size() != b.size()) return false;
        for (size_type i = 0; i < a.size(); ++i)
            if (!(a.start_[i] == b.start_[i])) return false;
        return true;
    }
    friend bool operator<(const vector& a, const vector& b) {   // 字典序
        return std::lexicographical_compare(a.begin(), a.end(), b.begin(), b.end());
    }
    friend bool operator!=(const vector& a, const vector& b) { return !(a == b); }
    friend bool operator> (const vector& a, const vector& b) { return b < a; }
    friend bool operator<=(const vector& a, const vector& b) { return !(b < a); }
    friend bool operator>=(const vector& a, const vector& b) { return !(a < b); }

private:
    // ---------- 三段核心底层逻辑，值得逐行读 ----------

    // 重新分配 n 容量并搬走全部元素（reserve/shrink_to_fit 的实现）
    void _M_reallocate(size_type n) {
        T* new_start = traits::allocate(alloc_, n);          // 1) 只拿裸内存，还没有对象
        const size_type sz = size();
        size_type i = 0;
        try {
            for (; i < sz; ++i)                              // 2) 逐个把旧元素搬过去
                traits::construct(alloc_, new_start + i,
                                  std::move_if_noexcept(start_[i]));   // 移动不noexcept就拷贝
        } catch (...) {                                      // 3) 搬一半失败：回滚
            _M_destroy_range(new_start, new_start + i);
            traits::deallocate(alloc_, new_start, n);
            throw;
        }
        clear();                                             // 4) 全部搬完才析构旧对象
        _M_deallocate();                                     //    归还旧内存
        start_  = new_start;
        finish_ = new_start + sz;
        end_    = new_start + n;
    }

    // 扩容并在 pos 处插入一个元素 —— push_back/insert 在满时都走这里
    // 真实源码：bits/vector.tcc 的 _M_realloc_insert，逻辑逐行一致
    template <class... Args>
    void _M_realloc_insert(const_iterator pos, Args&&... args) {
        const size_type old_size = size();
        // 真实源码用 _M_check_len 防止 old_size*2 溢出，这里从简
        const size_type new_cap = old_size ? old_size * 2 : 1;

        T* new_start = traits::allocate(alloc_, new_cap);
        const size_type idx = static_cast<size_type>(pos - start_);
        size_type done = 0;                                  // 已在新内存构造几个（回滚用）
        try {
            traits::construct(alloc_, new_start + idx, std::forward<Args>(args)...);
            ++done;
            for (size_type i = 0; i < idx; ++i) {            // pos 之前的旧元素
                traits::construct(alloc_, new_start + i, std::move_if_noexcept(start_[i]));
                ++done;
            }
            for (size_type i = idx; i < old_size; ++i) {     // pos 之后的旧元素，整体后移一位
                traits::construct(alloc_, new_start + i + 1, std::move_if_noexcept(start_[i]));
                ++done;
            }
        } catch (...) {                                      // 强异常安全：旧数据还完好
            _M_destroy_range(new_start, new_start + done);
            traits::deallocate(alloc_, new_start, new_cap);
            throw;
        }
        clear();
        _M_deallocate();
        start_  = new_start;
        finish_ = new_start + old_size + 1;
        end_    = new_start + new_cap;
    }

    void _M_fill_init(size_type n, const T& value) {
        if (n == 0) return;
        start_  = traits::allocate(alloc_, n);
        end_    = start_ + n;
        finish_ = start_;
        try {
            for (; finish_ != end_; ++finish_)
                traits::construct(alloc_, finish_, value);
        } catch (...) {
            _M_destroy_range(start_, finish_);
            _M_deallocate();
            start_ = finish_ = end_ = nullptr;
            throw;
        }
    }

    // 教学版要求前向迭代器以上（要先 distance 一次）；真实源码按迭代器类别分发，
    // 输入迭代器走 bits/stl_uninitialized.h 的 uninitialized_copy 单趟完成
    template <class It>
    void _M_range_init(It first, It last) {
        const size_type n = static_cast<size_type>(std::distance(first, last));
        if (n == 0) return;
        start_  = traits::allocate(alloc_, n);
        end_    = start_ + n;
        finish_ = start_;
        try {
            for (; first != last; ++first, ++finish_)
                traits::construct(alloc_, finish_, *first);
        } catch (...) {
            _M_destroy_range(start_, finish_);
            _M_deallocate();
            start_ = finish_ = end_ = nullptr;
            throw;
        }
    }
};

// reverse_iterator 用 std::reverse_iterator<iterator> 包装即可（真实源码同款做法）

} // namespace mystd

/*
// 用法示例：接口与 std::vector 一致，把 mystd 换成 std 可互相验证行为
#include "vector.hpp"
#include <cstdio>

int main() {
    mystd::vector<int> v{1, 2, 3};
    v.push_back(4);                       // 1 2 3 4
    v.emplace_back(5);                    // 1 2 3 4 5
    v.insert(v.begin() + 1, 99);          // 1 99 2 3 4 5
    v.erase(v.begin());                   // 99 2 3 4 5
    for (int x : v) printf("%d ", x);
    printf("\nsize=%zu capacity=%zu\n", v.size(), v.capacity());
}
// 观察：1 2 3 4 5 push_back 时第 4 个元素触发扩容（cap 3→6），
// gdb 单步进 push_back 就能看到 _M_realloc_insert 的完整流程
*/
