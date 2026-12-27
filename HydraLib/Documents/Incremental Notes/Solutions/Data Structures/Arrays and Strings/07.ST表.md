ST表（Sparse Table，稀疏表）是一种基于**倍增思想**的离线数据结构，核心用于解决静态区间可重复贡献查询，最典型的场景是**区间最值查询**（RMQ，Range Maximum/Minimum Query）。它的核心优势是预处理$O (n log n)$，单次查询$O (1)$，是静态 RMQ 场景下查询效率最高的方案之一，缺点是不支持动态修改数组元素。

### 倍增思想
倍增的核心是将区间长度按 2 的幂次拆分，用预处理好的小规模区间信息，快速合并得到任意区间的结果。
简单来说，就是先算好所有长度为$1、2、4、8、2^j$ 的区间的最值，后续查询时用这些 区间拼出目标区间的结果，本质是用空间换时间。
### 可重复贡献性
ST表能实现$O (1)$查询的根本原因，是查询的运算必须满足可重复贡献性：对于运算`op`，若满足`op(x,x) = x`，且区间重叠不会影响最终结果，则称该运算满足可重复贡献性。
- 支持的运算：max、min、gcd（最大公约数）、lcm（最小公倍数）、按位与、按位或
- 不支持的运算：求和、乘积、异或、均值(重叠区间会导致结果重复计算，无法得到正确值）

### 状态转移方程
对于每个长度为 $2^j$ 的区间，可以分为两个长度为 $2^{j-1}$ 的区间
- 左半段：i 到 i + $2^{j-1}$ - 1，对应`f[i][j-1]`
- 右半段：i + $2^{j-1}$ 到 i + $2^j$ - 1，对应`f[i + (1 << (j-1))][j-1]`
其中`i`代表区间起点下标，`j`代表区间长度幂次
所以状态转移方程为：`f[i][j] = max(f[i][j-1], f[i + (1 << (j-1))][j-1])`

代码实现：
```cpp
#include <iostream>
#include <algorithm>
using namespace std;

const int MAXN = 1e5 + 10;
const int LOG = 20;

int a[MAXN];        //原数组
int f[MAXN][LOG];   //ST表数组
int log_table[MAXN];//预处理log表，优化查询

void build_st(int n)
{
	//初始化边界
	for(int i = 1;i <= n;i++)
	{
		f[i][0] = a[i];
	}
	
	//预处理log_table
	log_table[1] = 0;
	for(int i = 2;i <= n;i++)
	{
		log_table[i] = log_table[i >> 1] + 1;
	}
	
	//倍增递推ST表
	for(int j = 1;j <= log_table[n];j++)
	{
		for(int i = 1;i <= n - (1 << j) + 1;i++)
		{
			f[i][j] = max(f[i][j-1], f[i + (1<<(j-1))][j-1]);
		}
	}
}

int query_st(int L,int R)
{
	int len = R - L + 1;
	int k = log_table[len];
	return max(f[L][k], f[R - (1 << k) + 1][k]);
}

int main()
{
	ios::sync_with_stdio(false);
	cin.tie(nullptr);
	
	int n,m;
	cin >> n >> m;
	for(int i = 1;i <= n;i++)
	{
		cin >> a[i];
	}
	
	build_st(n);
	while(m--)
	{
		int L,R;
		cin >> L >> R;
		cout << query_st(L,R) << '\n';
	}
	
	return 0;
}
```

二维 ST 表用于解决二维静态矩阵的区间最值查询，原理与一维完全一致，仅需对行、列两个维度分别做倍增。
- 状态定义：`f[i][j][k][l]`表示从矩阵 (i,j) 位置开始，行方向长度 $2^k$，列方向长度 $2^l$ 的矩形的最值。
- 预处理：先初始化`f[i][j][0][0] = a[i][j]`，再分别对行、列维度进行倍增转移。
- 查询：对于矩形区域 (x1,y1) 到 (x2,y2)，计算行方向 $k=log_2 (x2-x1+1)$，列方向 $l=log_2 (y2-y1+1)$，用 4 个矩形覆盖目标区域，合并最值即可。

洛谷例题：
- [x] [模板题](https://www.luogu.com.cn/problem/P3865)
- [ ] [最大公约数](https://www.luogu.com.cn/problem/P1890)
- [ ] [Balanced Lineup](https://www.luogu.com.cn/problem/P2880)
- [ ] [理想的正方形](https://www.luogu.com.cn/problem/P2216)
