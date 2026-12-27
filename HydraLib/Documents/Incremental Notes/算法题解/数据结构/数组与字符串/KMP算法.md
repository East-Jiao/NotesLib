# KMP 算法

## 核心思想

模式串自己匹配自己，预计算 **next（失配）数组**：`next[i]` = 子串 `p[0..i]` 的最长相等前后缀长度。失配时模式串指针跳到 `next` 位置继续比较，**主串指针永不回退**——把暴力 O(nm) 降到 O(n+m)。

## 求 next（模式串自匹配）

```cpp
// s: 主串, p: 模式串（下标从 0）
vector<int> build_next(const string& p) {
    int m = p.size();
    vector<int> nxt(m, 0);            // nxt[0]=0
    for (int i = 1, j = 0; i < m; i++) {
        while (j && p[i] != p[j]) j = nxt[j - 1];  // 失配沿 next 链回退
        if (p[i] == p[j]) j++;
        nxt[i] = j;
    }
    return nxt;
}
int kmp(const string& s, const string& p) {
    auto nxt = build_next(p);
    for (int i = 0, j = 0; i < (int)s.size(); i++) {
        while (j && s[i] != p[j]) j = nxt[j - 1];
        if (s[i] == p[j]) j++;
        if (j == (int)p.size()) return i - j + 1;  // 命中起始下标
    }
    return -1;
}
```

## 复杂度

| 项目 | 值 |
|---|---|
| 预处理 | O(m) |
| 匹配 | O(n) |
| 关键不变量 | j 每轮最多 +1，回退由 while 摊还，总回退 ≤ 总前进 |

## 追问预警

- next 的含义必须一字不差：**最长相等前后缀**（不是出现次数、不是回文）
- 为什么主串指针 i 不回退：失配说明前 j 个字符已匹配，主串下一段信息已在 next 里
- 变体：扩展 KMP（Z 函数）求每个后缀与模式串的最长公共前缀；字符串哈希可替代但有两哈希碰撞风险
- **游戏关联**：敏感词过滤（AC 自动机=多模式 KMP+trie）、配置文本查找、协议帧同步
