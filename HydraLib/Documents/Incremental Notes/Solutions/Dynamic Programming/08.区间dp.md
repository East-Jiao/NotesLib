分区间dp，先求小区间，再合并成大区间

状态定义：
`dp[i][j]`表示区间$[i,j]$的最优答案

状态转移：
把区间拆成$[i,k]$和$[k+1,j]$
于是：
$$dp[i][j] = min/max(dp[i][j],dp[i][k]+dp[k+1][j]+sum(i,j))$$
然后枚举断点k

代码示例：
```cpp
#include <iostream>
#include <algorithm>
#include <climits>
using namespace std;
int main()
{
    int N;
    cin >> N;
    int dp[N+1][N+1];
    int m[N+1],s[N+1];
    s[0] = 0;
    
    for(int i = 1;i <= N;i++)
    {
        for(int j = 1;j <= N;j++)
        {
            dp[i][j] = INT_MAX;
        }
    }
    for(int i = 1;i <= N;i++)
    {
        cin >> m[i];
        s[i] = m[i] + s[i-1];
        dp[i][i] = 0;
    }

    for(int len = 2;len <= N;len++)    //区间长度从2开始
    {
        for(int i = 1;i + len - 1 <= N;i++)
        {
            int j = i + len -1;
            for(int k = i;k < j;k++)
            {
                dp[i][j] = min(dp[i][j],dp[i][k]+dp[k+1][j]+(s[j]-s[i-1]));
            }
        }
    }
    
    cout << dp[1][N];
    
    return 0;
}
```


洛谷例题：
- [x] [石子合并(弱化版)](https://www.luogu.com.cn/problem/P1775)
- [x] [回文子串](https://www.luogu.com.cn/problem/P1435)
- [ ] [Manacher](https://www.luogu.com.cn/problem/P3805)
- [ ] [石子合并](https://www.luogu.com.cn/problem/P1880)
- [ ] [能量项链](https://www.luogu.com.cn/problem/P1063)
- [ ] [涂色](https://www.luogu.com.cn/problem/P4170)
- [ ] [248 G](https://www.luogu.com.cn/problem/P3146)
- [ ] [加分二叉树](https://www.luogu.com.cn/problem/P1040)
- [ ] [合唱队](https://www.luogu.com.cn/problem/P3205)
- [ ] [字符串折叠](https://www.luogu.com.cn/problem/P4302)
- [ ] [方块消除](https://www.luogu.com.cn/problem/P2135)

