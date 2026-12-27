# unordered_map

`unordered_map` 是 C++ STL 中的无序关联容器，底层基于哈希表(Hash Table)实现，用于存储键值对（key-value）。它具有以下核心特性：
- **键唯一性**：所有键必须唯一，重复键插入会覆盖原有值
- **无序性**：元素存储顺序与插入顺序无关，由键的哈希值决定
- **高效查找**：平均情况下查找、插入、删除的时间复杂度为$O(1)$
- **键值对存储**：每个元素是 `std::pair<const Key, T>` 类型
包含在头文件`<unordered_map>`中

使用示例：
```C++
//1.声明
unordered_map<int,string> mp;

//2.插入
mp[1] = "one";
mp.insert({2,"two"});
mp.insert(make_pair(3,"three"));
mp.emplace(4,"four");                //C++11 更高效
mp.try_emplace(5,"five");            //C++17 更安全

//3.查找
string s1 = mp[1];

auto it = mp.find(2);
if(it != mp.end())
{
	string s2 = it->second;
}

if(mp.count(3))
{
	//...
}

try
{
	string s3 = mp.at(3);
} catch(const out_of_range& e){
	//...
}

//4.删除
auto it = mp.find(2);
if(it != mp.end())
{
	mp.erase(it);
}

mp.erase(1);
mp.clear();

//5.遍历
for(const auto& pair : mp)
{
	cout << pair.first << ':' << pair.second << endl;
}

for(auto it = mp.begin();it != mp.end();it++)
{
	cout << it->first << ':' << it->second << endl;
}

//6.其他常用函数
mp.size();            // 返回元素个数
mp.empty();           // 判断是否为空
mp.reserve(100);      // 预分配至少能容纳100个元素的空间（避免多次扩容）
mp.bucket_count();    // 返回当前桶的数量
mp.load_factor();    // 返回负载因子（元素个数/桶数）
```

洛谷例题：
- [ ] [程序自动分析](https://www.luogu.com.cn/problem/P1955)
- [x] [A-B数对](https://www.luogu.com.cn/problem/P1102)


# unordered_multimap
一个键能对应多个值的unordered_map
包含在头文件`<unordered_map>`
使用示例：
```C++
//1.声明
//2.插入
//3.查找
//4.遍历
//5.其他常用函数同unordered_map
//其他基本与multimap类似
```

洛谷例题：
- [ ] [家谱](https://www.luogu.com.cn/problem/P2814)
- [ ] [字串变换](https://www.luogu.com.cn/problem/P1032)

