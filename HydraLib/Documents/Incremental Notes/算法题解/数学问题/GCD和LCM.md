gcd(a,b) 表示同时整除 a 和 b 的最大整数，即**最大公约数**
计算两个整数的最大公约数，使用**欧几里得算法(辗转相除法)**
$$gcd(a,b) = gcd(b,a \; mod \; b)$$
因为如果$d$能整除$a$和$b$，那么$d|(a-kb)$，而$a\; mod\; b=a-kb$，所以公约数集合不变

代码示例：
```cpp
int gcd(int a,int b)
{
	return (b == 0) ? a : gcd(b,a % b);
}
```
实际上在`<algorithm>`里有STL库里的函数求gcd
```cpp
int g = gcd(a,b);
```


lcm(a,b) 表示同时是 a 和 b 倍数的最小整数，即**最小公倍数**
由于$gcd(a,b) \times lcm(a,b) = a \times b$
因此：
$$\operatorname{lcm}(a,b) = \frac{a \times b}{\gcd(a,b)}$$
代码示例：
```cpp
long long lcm(long long a,long long b)
{
	return a / gcd(a,b) * b;
}
```
不写`a*b/gcd(a,b)`的原因是防止爆long long


常用性质：
1. $gcd(a,b)=gcd(b,a)$
2. $gcd(a,a)=a$
3. $gcd(a,0)=a$
4. $gcd(ka,kb)=k ⋅ gcd(a,b)$
5. 连续两个整数一定互质，$gcd(n,n+1)=1$

求多个数的gcd
```cpp
int g = a[1];
for(int i = 2;i <= n;i++)
{
	g = gcd(g,a[i]);
}
```

求多个数的lcm
```cpp
int l = a[1];
for(int i = 2;i <= n;i++)
{
	l = l / gcd(l,a[i]) * a[i];
}
```


洛谷例题：
- [x] [裴蜀定理](https://www.luogu.com.cn/problem/P4549)
- [x] [最大公约数和最小公倍数问题](https://www.luogu.com.cn/problem/P4549)
- [ ] [添加括号III](https://www.luogu.com.cn/problem/P2651)
- [x] [Hankson的趣味题](https://www.luogu.com.cn/problem/P1072)

