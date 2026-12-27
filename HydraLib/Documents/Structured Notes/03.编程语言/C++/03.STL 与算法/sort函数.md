定义在`<algorithm>`头文件中，底层是优化后的内省排序，默认升序
时间复杂度稳定为$O(nlogn)$.
排序区间是左闭右开

基本语法：
`sort(起始地址,结束地址);`
`sort(起始地址,结束地址,比较函数);`

常见用法：
1. 普通数组排序
  ```c++
int arr[] = {3, 1, 4, 2, 5};
int n = sizeof(arr) / sizeof(arr[0]);
//默认升序
sort(arr, arr + n);                    //此时变为{1, 2, 3, 4, 5}
//降序排序
sort(arr, arr + n, greater<int>());    //此时变为{5, 4, 3, 2, 1}
  ```
2. vector容器排序
```c++
vector<int> arr = {5, 2, 4, 1, 3};
//默认升序
sort(arr.begin(), arr.end());                    //此时变为{1, 2, 3, 4, 5}
//降序排序
sort(arr.begin(), arr.end(), greater<int>());    //此时变为{5, 4, 3, 2, 1}
```
3. 结构体排序(自定义排序规则)
```c++
#include <iostream>
#include <algorithm>
#include <string>
using namespace std;
struct Student
{
	string name;
	int score;
};

//自定义规则，此处按分数降序，分数相同按名字升序
bool cmp(const Student &a, const Student &b)
{
	if(a.score != b.score)
	{
		return a.score > b.score;
	}
	return a.name < b.name;        //字典序
}

int main()
{
	Student students[4] = {{"张三",91},{"李四",85},{"王五",13},{"赵六",78}};
	sort(students, students + 4, cmp);
	return 0;
}
```

注意事项：
1. sort仅支持**可随机访问**的容器/数组，比如：数组、vector、deque，不能直接对链表使用
2. 自定义比较函数必须满足**严格弱序**，不能写$a>=b$这类判断，否则出发未定义行为，可引发程序崩溃。
3. cmp函数只能有两个参数，即规则下要比较的两个数据