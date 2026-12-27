---
aliases:
  - 链表
---
链表是一种物理存储**非连续、非顺序**的线性存储结构，数据元素的逻辑顺序通过节点间的指针链接实现。

每个节点由两部分组成：
- **数据域**：存储实际数据元素。
- **指针域**：存储下一个（或上一个）节点的内存地址。

## list 双向循环链表
### 1. 内部实现原理
`std::list` 底层是带头哨兵节点的双向循环链表：
- 每个节点包含：`数据域` + `prev指针`（指向前驱） + `next指针`（指向后继）
- 容器维护一个不存储数据的哨兵节点：
    - 空链表时：哨兵的 `prev` 和 `next` 都指向自己
    - 非空时：哨兵的 `next` 指向第一个元素，`prev` 指向最后一个元素
    - `begin()` = 哨兵 ->next，`end()` = & 哨兵（永远有效，不会因插入删除失效）
### 2. 核心特点
- 支持**双向迭代器**（可 `++` 也可 `--`）
- 任意位置插入 / 删除：**O(1)**（已知迭代器时）
- 迭代器失效规则：仅指向被删除元素的迭代器失效，其余全部有效
- 不支持随机访问（不能用 `[]`，访问第 k 个元素需 O (k) 时间）
- 内存开销：每个节点额外占用 2 个指针（64 位系统下 16 字节）
### 3.用法示例
```C++
#include <iostream>
#include <list>
using namespace std;

int main()
{
	//1.构造
	list<int> l1;                  //空链表
	list<int> l2(5,10);            //5个10
	list<int> l3 = {1,3,2,4,5};    //初始化列表
	list<int> l4(l3);              //拷贝构造
	
	//2.插入 O(1)
	l1.push_back(6);
	l1.push_front(0);
	auto it = l1.begin();
	l1.insert(next(it),1);    //在第二个位置插入1
	
	//3.删除 O(1)
	l1.pop_back();
	l1.pop_front();
	l1.erase(it);    //删除指定迭代器元素，返回下一个迭代器
	l1.remove(3);    //删除所有值为3的元素
	l1.remove_if([](int x){
		return x % 2 == 0;
	});              //删除所有偶数
	l1.clear();      //清空所有元素
	bool bo = l1.empty();
	
	//4.访问 O(1)
	int a = l3.front();
	int b = l3.back();
	
	//5.遍历
	for(int x : l3)
	{
		cout << l3 << endl;
	}
	for(auto it = l3.begin();it != l3.end();it++)
	{
		cout << *it << endl;
	}
	
	//6.成员算法函数
	l4.sort();    //归并排序 O(logn) 不能用std::sort
	l4.reverse(); //O(n)
	l2.unique();  //删除相邻重复元素，需要先排序
	l4.merge(l2); //合并两个有序列表，合并后l2为空
	
	//7.高效转移元素
	list<int> a = {1,2,3},b = {4,5,6};
	a.splice(a.end(),b);    //将b全部转移到a的尾部，b变为空
	a.splice(a.begin(),a,prev(a.end()))    //将a的最后一个元素转移到开头
	
	return 0;
}
```
注意事项：
- `splice` 是 `list` 独有的神器：直接转移节点内存，无需拷贝数据，在 LRU 缓存、链表合并等场景性能极高
- 频繁查找元素时，用**数组 + 迭代器**优化：用数组记录每个值对应的迭代器，将查找从$O (n)$降为$O (1)$


## 二、forward_list 单向链表
### 1. 内部实现原理
`std::forward_list` 底层是带头节点的单向链表：
- 每个节点仅包含：`数据域` + `next指针`（指向后继）
- 容器维护一个不存储数据的头节点，`end()` 迭代器指向 `NULL`
- 比 `list` 节省 50% 的指针内存（64 位系统下每个节点少 8 字节）
### 2. 核心特点
- 内存开销最小的 STL 线性容器
- 插入 / 删除操作：**O(1)**（仅能在迭代器指向元素的**之后**进行）
- 仅支持**单向迭代器**（只能 `++`，不能 `--`）
- 不支持尾部操作：无 `push_back()`、`pop_back()`、`back()`
- 不支持随机访问，查找效率与 `list` 相同

### 3.用法示例
```C++
#include <iostream>
#include <forward_list>
using namespace std;
int main()
{
	//1.构造同list
	forward_list<int> fl = {1,3,2,4,5};
	
	//2.插入，只能在指定位置后操作
	fl.push_front(0);
	auto it = fl.before_begin();
	fl.insert_after(it, -1);    //在最开头插入-1(头节点之后) 
	fl.insert_after(next(it, 3), 100);    //在第3个元素之后插入100
	
	//3.删除，只能删除指定位置之后的元素
	fl.pop_front();
	fl.erase_after(it);    //删除头节点之后的第一个元素
	fl.erase_after(next(it, 2), fl.end());    //删除第3个元素到末尾
	//fl.clear()
	//bool bo = fl.empty();
	
	//4.遍历，仅支持正向遍历
	for(int x : fl)
	{
		cout << x << endl;
	}
	
	//5.成员算法函数
	fl.sort();
	fl.reverse();
	fl.unique();
	fl.merge(forward_list<int>{6,7,8});
	
	return 0;
}
```

## 三、STL 链表应用场景

1. **std::list 首选场景**：
    - 频繁在任意位置插入 / 删除元素（如模拟题、队列安排）
    - 需要双向遍历（如回文判断、双向队列）
    - 实现 LRU 缓存、哈希表拉链法、有序链表合并
    - 约瑟夫环等经典链表模拟问题
2. **std::forward_list 首选场景**：
    - 嵌入式系统等内存极度受限的环境
    - 仅需单向遍历的场景（如实现单向栈、日志链表）
    - 哈希表冲突链（每个冲突链很短，单向遍历足够）

