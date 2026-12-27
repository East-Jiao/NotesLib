set是存储唯一、有序元素的容器，底层是红黑树
包含在头文件`<set>`中
代码示例：
```C++
//1.构造
set<int> s1;
set<int,greater<int>> s2;    //降序
set<int> s3(s1.begin(),s1.end());
set<int> s4(s1);

//2.插入
//insert()返回pair<iterator,bool>
//iterator指向新元素或重复元素
//bool返回是否插入成功
pair<set<int>::iterator, bool> res = s1.insert(10);
s1.insert({1, 2, 3}); 
s1.insert(s3.begin(), s3.end()); 

//3.删除
s1.erase(10);             // 删除值为10的元素，返回删除的个数（set中为0或1）
s1.erase(s1.begin());     // 删除迭代器指向的元素，返回下一个迭代器（C++11）
s1.erase(s1.begin(), s1.end());
s1.clear(); 

//4.查找与计数
auto it = s1.find(10);    // 查找值为10的元素，找到返回迭代器，否则返回s1.end()
int cnt = s1.count(10);   // 统计值为10的元素个数（set中为0或1）
bool empty = s1.empty();  // 判断是否为空
int size = s1.size();     // 获取元素个数

//5.范围查询
auto lower = s1.lower_bound(5);
auto upper = s1.upper_bound(5);
auto range = s1.equal_range(5);  // 返回pair<lower, upper>，表示等于5的元素范围

//6.遍历
for (auto it = s1.begin(); it != s1.end(); ++it)
{
	cout << *it << " ";
}

for (int num : s1)
{
	cout << num << " ";
}
```

### multiset
- 由于允许重复元素，插入永远成功，因此`insert()`不再返回`pair`，而是直接返回**指向新插入元素的迭代器**
- `count(value)`返回**所有等于 value 的元素个数**，而不是 0 或 1
- `erase(value)`：删除**所有**等于 value 的元素，返回删除的总个数
- `erase(iterator)`：只删除**该迭代器指向的一个元素**，返回下一个迭代器
- `find(value)`：返回**第一个**等于 value 的元素的迭代器
- `equal_range(value)`：返回`pair<iterator, iterator>`，表示**所有**等于 value 的元素的范围，这是遍历 multiset 中重复元素的标准方法

### unordered_set与unordered_multiset
这俩和set/multiset的关系可以类比map与unordered_map