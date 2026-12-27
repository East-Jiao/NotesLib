# 串的基本概念

串（字符串）是内容受限的线性表：元素只能是字符。
- **子串**：串中任意连续字符组成的序列；**主串**：包含子串的串
- 字符在串中的位置 = 该字符在串中的**序号**（从 1 开始）；子串位置 = 首字符位置
- 空串（长度 0）≠ 空格串（由空格组成）

### 存储结构
| 方式 | 说明 |
|---|---|
| 定长顺序存储 | `char ch[MaxSize]` + 长度；简单但有截断风险 |
| 堆分配存储 | 运行时 malloc 按需分配（C 的 char* 动态串） |
| 块链存储 | 每结点存若干字符（存储密度低，少用） |

# 朴素模式匹配 BF（暴力）

主串长 n，模式串长 m：从主串每个位置开始逐一比对，失配则**主串回退到起始位 +1、模式串回到 0** 重来。

```cpp
// 返回模式串在主串中首次出现的下标，失败返回 -1（下标从 0）
int Index_BF(char s[], int n, char t[], int m) {
	for (int i = 0; i <= n - m; i++) {
		int j = 0;
		while (j < m && s[i + j] == t[j]) j++;
		if (j == m) return i;           // 全部匹配成功
	}
	return -1;
}
```
- 最好 O(m)（开头就中），最坏 **O(nm)**（如 s=aaaa...ab）
- 简单直观但主串指针回退，效率低 → KMP 优化

# KMP 算法

核心思想：失配时**主串指针 i 不回退**，利用已匹配部分的信息，让模式串滑到合适位置继续——模式串该滑多远由 **next 数组**预先算好。

### next 数组（核心）
`next[j]` = 模式串前 j 个字符（t[0..j-1]）中，**最长相等前后缀的长度**（不含自身）。
失配在 t[j] 时，模式串直接滑到 `j' = next[j]` 继续比较——因为 t[0..next[j]-1] 与失配点前的串后缀已经相等，无需重复比较。

### 手算示例：t = "ababaa"（下标 0~5）
| j | t[0..j-1] | 最长相等前后缀 | next[j] |
|---|---|---|---|
| 0 | （空） | 规定为 0 | 0 |
| 1 | a | 无 | 0 |
| 2 | ab | 无 | 0 |
| 3 | aba | a | 1 |
| 4 | abab | ab | 2 |
| 5 | ababa | aba | 3 |
| 6（j=6 即 t[5] 失配用） | ababaa | a | 1 |

所以 `next = {0, 0, 0, 1, 2, 3}`

### 代码（0 开始下标版本）
```cpp
// 求 next 数组：模式串自我匹配，O(m)
void GetNext(char t[], int m, int next[]) {
	next[0] = 0;
	int k = 0;                          // k：当前最长相等前后缀长度
	for (int i = 1; i < m; i++) {
		while (k > 0 && t[i] != t[k]) k = next[k - 1];   // 失配回退
		if (t[i] == t[k]) k++;
		next[i] = k;
	}
}

// KMP 主过程：O(n)，i 永不回退
int Index_KMP(char s[], int n, char t[], int m) {
	int next[MaxSize];
	GetNext(t, m, next);
	int k = 0;                          // 已匹配的模式串长度
	for (int i = 0; i < n; i++) {
		while (k > 0 && s[i] != t[k]) k = next[k - 1];
		if (s[i] == t[k]) k++;
		if (k == m) return i - m + 1;   // 匹配成功，返回起始位置
	}
	return -1;
}
```
复杂度：求 next O(m) + 匹配 O(n) = **O(m+n)**（i、k 都是只进不退，均摊分析）

### nextval（进一步优化）
next 的缺陷：滑过去的位置若字符与失配字符相同，必然再失配。nextval 直接"跳过这些注定失败的比较"：
`nextval[j] = (t[j] == t[next[j]]) ? nextval[next[j]] : next[j]`（递推计算）。考试要求能手算 next 和 nextval 两张表。

### 教材差异提醒
严蔚敏/王道教材 next 数组**从下标 1 开始**，且 `next[1]=0、next[2]=1`，值为"最长相等前后缀长度 + 1"——手算考题按教材公式；上面代码是竞赛常用的 0 开始版本，本质相同。

# STL string 对照

```cpp
#include <string>
string s = "hello world";
s.length();  s.size();            // 长度
s.substr(6, 5);                   // 从下标6取5个字符 → "world"
s.find("world");                  // 首次出现下标，找不到返回 string::npos
s.replace(0, 5, "HELLO");         // 替换
s += " ok";                       // 拼接
s.c_str();                        // 转 char*（与 C 函数交互）
// 比较：直接用 == < > 按字典序
```

# 注意事项

- ❌ 手算 next 时把"相等前后缀"算成包含整个串（必须**真前后缀**，长度 < j）
- ❌ KMP 失配后让主串 i 回退（KMP 的意义就是 i 不回退）
- ❌ 混淆 0 开始 / 1 开始两套 next（先确认教材约定再动笔）
- ❌ BF 匹配成功后忘记返回的是**主串**中的起始位置
- ✅ 判断一个串是否为另一个的子串、求最小周期等问题，先想 KMP 的 next 数组
