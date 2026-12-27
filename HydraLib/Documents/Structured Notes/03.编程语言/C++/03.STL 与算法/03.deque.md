---
aliases:
  - 双端队列
---
是一种支持在队头（front）和队尾（back）两端，都能高效执行插入、删除操作的线性数据结构。
包含在头文件`<deque>`中

常用函数：
```C++
deque<int> dq;

//入队
dq.push_back(1);    // 1
dq.push_back(2);    // 1 2
dq.push_front(0);   // 0 1 2
dq.push_front(-1);  // -1 0 1 2

//访问
int a = dq.back();    // 2
int b = dq.front();   // -1
int c = dq[1];        // 0
int d = dq.size();    // 4

//出队
dq.pop_back();    // -1 0 1
dq.pop_front();   // 0 1

//遍历可类似vector

//清空与判空
dq.clear();
bool bo = dq.empty();    // true
```

其他函数：
```C++
dq.resize(5,2);   //队列大小调整为4，超出部分丢弃，不足部分用0从队尾补足(省略用默认值)
// 0 1 2 2 2

//返回迭代器起始/结束位置,r*表示反向迭代器
auto be = dq.begin();
auto en = dq.end();
auto rbe = dq.rbegin();
auto ren = dq.rend();

//erase()函数,返回下一个函数的迭代器
//erase(pos);
dq.erase(dq.begin() + 1);    // 0 2 2 2
//erase(l,r);  范围[l,r)
dq.erase(dq.begin(),dq.begin() + 2);    // 2 2

//insert()函数，返回新元素迭代器
//insert(pos,val);
dq.insert(dq.begin()+1, 3);    // 2 3 2
//insert(pos,cnt,val);
dq.insert(dq.end(), 3, 0);     // 2 3 2 0 0 0
```

注意事项：
erase()队尾时使用迭代器end() - 1
insert()队尾时使用迭代器end()
