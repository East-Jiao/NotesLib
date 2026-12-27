# map

`std::map` 的强大能力源于其底层数据结构——红黑树(Red-Black Tree)，这是一种自平衡的二叉搜索树。这种结构保证了所有操作，例如插入、删除或查找一个元素的时间复杂度，都稳定在$O(log n)$，效率非常高。
红黑树的自平衡特性也确保了`map`中的元素会按Key的升序自动排序。
包含在头文件`<map>`中

使用示例：
```C++
#include <map>

//1.声明
map<int,string> mp1;
map<int,string> mp2 = {{1,"apple"}, {2,"banana"}, {3,"cherry"}};
map<int,string> mp3(mp2);

//2.插入元素
mp1.insert(pair<int,string>(1,"apple"));    //不常用
mp1.insert({4,"date"}, {5,"elderberry"});   //插入多个
mp1.insert(make_pair(2,"banana"));
mp1[3] = "cherry";    //最常用

//3.访问元素
string fruit = mp1[1];
string fruit2 = mp1.at(2);

map<int,string>::iterator it = mp1.find(3);
if(it != mp1.end())
{
	string fruit3 = it->second;
}
// it->first是键，it->second是值

//4.删除元素
mp1.erase(1);

map<int, string>::iterator it = mp1.find(2);
if(it != mp1.end())
{
	mp1.erase(it);
}

mp1.erase(mp1.begin(),mp1.find(4));    //删除第一个到键为4间的元素
mp1.clear();

//5.查找元素
//使用find(key)函数     返回指向key对应元素的迭代器，找不到返回end()
//使用count(key)函数    返回key对应元素数量map中键唯一，count返回0/1
//使用contains(key)函数 查找是否存在key对应元素，返回true/false

//6.遍历
//使用迭代器遍历
for(map<int, string>::iterator it = mp1.begin(); it != mp1.end(); ++it)
{
	cout << it->first << " -> " << it->second << endl;
}

//使用范围for循环
for(auto &pair : mp1)
{
	cout << pair.first << " -> " << pair.second << endl;
}

//使用结构化绑定
for(auto &[key, value] : mp1)
{
	cout << key << " -> " << value << endl;
}

//7.其他常用函数
mp1.size();            // 返回元素个数
mp1.empty();           // 判断是否为空
mp1.begin();           // 返回指向第一个元素的迭代器
mp1.end();             // 返回指向最后一个元素之后的迭代器
mp1.rbegin();          // 返回指向最后一个元素的反向迭代器
mp1.rend();            // 返回指向第一个元素之前的反向迭代器
mp1.lower_bound(2);    // 返回第一个键 >= 2的元素的迭代器
mp1.upper_bound(2);    // 返回第一个键 > 2的元素的迭代器
```

### 注意事项
1. **`[]`运算符的副作用**：如果访问的键不存在，会自动插入该键，值为默认值。这可能会导致意外的元素插入。
2. **迭代器失效**：在 map 中插入元素不会使任何迭代器失效；删除元素只会使指向被删除元素的迭代器失效。
3. **键的唯一性**：map 中的键是唯一的，如果插入一个已存在的键，insert 函数会失败，而 `[]`运算符会覆盖原来的值。
4. **性能考虑**：如果不需要有序性，优先使用`unordered_map`，它的查找速度更快。


洛谷例题：
- [x] [贪婪的送礼者](https://www.luogu.com.cn/problem/P1201)
- [x] [统计数字](https://www.luogu.com.cn/problem/P1097#)
- [x] [于是他错误的点名开始了](https://www.luogu.com.cn/problem/P2580)
- [x] [找筷子](https://www.luogu.com.cn/problem/P1469)
- [ ] [逆序对](https://www.luogu.com.cn/problem/P1908)


# multimap
一个键能对应多个值的map
包含在头文件`<map>`

使用示例：
```C++
#include <map>

//1.声明
multimap<int, string> mmp1;
multimap<int, string> mmp2 = {
	{1, "apple"}, {1, "apricot"}, {2, "banana"}, {2, "blueberry"}
};
multimap<int, string> mmp3(mmp2);

//2.插入
mmp1.insert(pair<int, string>(1, "apple"));
mmp1.insert(make_pair(1, "apricot"));
mmp1.insert({{2, "banana"}, {2, "blueberry"}, {3, "cherry"}});
//在指定位置插入，优化性能(O(logn) -> O(1))，插入到指定位置前面
auto it = mmp1.find(2);
mmp1.insert(it, make_pair(2, "blackberry"));

//3.查找
//由于存在重复键，find()只返回第一个匹配键的迭代器，count()返回该键的元素总数
multimap<int, string>::iterator it = mmp1.find(1);
if(it != mmp1.end())
{
	cout << it->first << " -> " << it->second << endl;
}

int count = mmp1.count(1);

//返回一个pair<iterator, iterator>，第一个是第一个匹配的迭代器，第二个是最后一个匹配之后的迭代器
auto range = mmp1.equal_range(1);
for(auto it = range.first; it != range.second; ++it)
{
	cout << it->first << " -> " << it->second << endl;
}

//4.删除
int num_erased = mmp1.erase(1);    //返回删除的元素个数

auto it = mmp1.find(2);
if(it != mmp1.end())
{
	mmp1.erase(it);               //只删除第一个键为2的元素
}

mmp1.erase(mmp1.begin(), mmp1.find(3));
mmp1.clear();

//5.遍历
for(multimap<int, string>::iterator it = mmp1.begin(); it != mmp1.end(); ++it)
{
	cout << it->first << " -> " << it->second << endl;
}

for(auto &pair : mmp1)
{
	cout << pair.first << " -> " << pair.second << endl;
}

for(auto &[key, value] : mmp1)
{
	cout << key << " -> " << value << endl;
}

//按组遍历相同键的元素(最常用的multimap特有遍历方式)
int current_key = -1;
for(auto &[key, value] : mmp1)
{
	if(key != current_key)
	{
		cout << key << ":" << endl;
		current_key = key;
	}
	cout << " " << value << endl;
}

//6.其他常用函数
mmp1.size();            // 返回元素个数
mmp1.empty();           // 判断是否为空
mmp1.begin();           // 返回指向第一个元素的迭代器
mmp1.end();             // 返回指向最后一个元素之后的迭代器
mmp1.rbegin();          // 返回指向最后一个元素的反向迭代器
mmp1.rend();            // 返回指向第一个元素之前的反向迭代器
mmp1.lower_bound(2);    // 返回第一个键 >= 2的元素的迭代器
mmp1.upper_bound(2);    // 返回第一个键 > 2的元素的迭代器
```

### 注意事项
1. **不支持`[]`和`at()`**：访问元素必须使用 `find()` 或 `equal_range()`
2. **`erase(key)`的行为**：会删除所有具有该键的元素，如果只想删除一个，必须使用迭代器版本
3. **`find()`的局限性**：只返回第一个匹配的元素，要获取所有匹配元素必须使用 `equal_range()`
4. **`equal_range()`的高效性**：`equal_range()` 是$O(log n)$时间复杂度，比先 `find()` 再逐个遍历更高效
5. **性能考虑**：如果不需要有序性，优先使用 `unordered_multimap`，它的查找速度更快

洛谷例题：
- [x] [阅读理解](https://www.luogu.com.cn/problem/P3879)
- [ ] [分组](https://www.luogu.com.cn/problem/P4447)
- [ ] [金明的预算方案](https://www.luogu.com.cn/problem/P1064)

