分为`lower_bound`和`upper_bound`，定义在`<algorithm>`头文件中
在**已排序的序列中**查找目标值的边界位置，是一个二分查找算法
比较次数为 $O(\log n)$。标准算法接受前向迭代器，非随机访问时推进迭代器可能要线性次数。对 map 和 set 优先使用成员 lower_bound 或 upper_bound。

下界 lower_bound : 第一个不小于目标值的位置(左起点)
上界 upper_bound : 第一个大于目标值的位置(右终点的下一个位置)
默认按升序排序比较

基本语法：
`lower_bound(起始位置,结束位置,目标值)`
`lower_bound(起始位置,结束位置,目标值,自定义比较函数)`
`upper_bound(起始位置,结束位置,目标值)`
`upper_bound(起始位置,结束位置,目标值,自定义比较函数)`
返回值是迭代器，类型与传入起始/结束位置的容器迭代器类型相同。
降序需要自定义比较函数
```c++
auto comp = [](int a, int b){ return a > b; };
```

常见用法：
```c++
#include <algorithm>
#include <vector>
using namespace std;
int main()
{
	vector<int> arr = {1,3,3,3,5,7,8,9,11,11,13,15};
	int target = 3;
	
	//用auto自动判断迭代器类型
	auto lower = lower_bound(arr.begin(),arr.end(),target);
	auto upper = upper_bound(arr.begin(),arr.end(),target);
	//*lower 和 *upper代表指向的值，此处为3和5
	
	//获取下标的方法
	int lower_idx = lower - arr.begin();    //1
	int upper_idx = upper - arr.begin();    //4
	
	int count = upper_idx - lower_idx;    //target出现次数
	
	return 0;
}
```

注意事项：
1. 如果target不存在，但是有大于target的值，则lower与upper返回值相同，都是指向第一个大于 target 值的迭代器；
2. 如果target不存在，且所有值都小于target，则lower与upper返回值相同，都是arr.end()；
3. 判断元素是否存在：
```c++
if(lower != arr.end() && *lower == target)
{
	//存在
}
else
{
	//不存在
}
```

