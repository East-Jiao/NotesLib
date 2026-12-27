定义在`<numeric>`头文件中，是一个连续序列生成工具，专门用来给容器/数组快速填充连续递增的数值，告别循环赋值

基本语法：
`iota(起始位置,结束位置,起始值)`

常见用法：
1. 给vector生成连续下标
```c++
vector<int> idx(5);
iota(idx.begin(), idx.end(), 0);
```
2. 生成任意起始值连续序列
```c++
vector<int> arr(5);
iota(arr.begin(), arr.end(), 10);    //从10开始
```
3. 给普通数组填充
```c++
int arr[5];
iota(arr, arr + 5, 1);
```
4. 生成连续字符
```c++
vector<char> c(5);
iota(c.begin(), c.end(), 'a');    //c:{'a', 'b', 'c', 'd', 'e'}
```
5. 生成连续浮点数
```c++
vector<double> d(3)
iota(d.begin(), d.end(), 1.5);    //d:{1.5, 2.5, 3.5}
```
6. 自定义类型(重载 `++` 运算符)
```c++
struct MyNum
{
	int val;
	MyNum(int v) : val(v) {}
	MyNum& operator++()
	{
		val += 2;    //自定义步长为2
		return *this;
	}
};

vector<MyNum> v(3);
iota(v.begin(), v.end(), MyNum(0));
//v:{0, 2, 4}
```
7. 给std::array填充
```c++
#include <array>
array<int,3> arr;
iota(arr.begin(), arr.end(), -2);
```

注意事项：
1. `std::iota` 只会**赋值**，不会扩容容器；
2. 区间是左闭右开；
3. 步长固定为+1，想修改步长要么用自定义类型重载 `++` ，要么用`std::generate`或`std::transform`替代；
4. C++20新增范围版，`std::ranges::iota`，可以直接传容器。
```c++
#include <ranges>
vector<int> v(5);
ranges::iota(v, 0);
```