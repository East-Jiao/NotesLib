# 按字节填充与按元素赋值

`std::memset(ptr, value, count)` 将 value 转为 unsigned char，再重复写 count 个字节。`std::fill` 按迭代器范围给各个元素赋值。若目的是把四个 int 设为 1，应选择后者。常见 8 位字节、32 位 int 的实现上，逐字节写 1 得到的位模式是 0x01010101，值为 16843009。

```cpp
#include <algorithm>
#include <cassert>
#include <cstring>
#include <iterator>
int main() {
    unsigned char bytes[8];
    std::memset(bytes,0xff,sizeof bytes);
    int a[4]{};
    std::fill(std::begin(a),std::end(a),1);
    assert(a[3]==1 && bytes[0]==255);
}
```

## 边界
数组作普通函数形参会调整为指针，此时 sizeof 只给出指针大小。传入 span 或显式长度让边界可见。字节写入不能替代构造或赋值，不能用它清空 string 和 vector。即使类型可平凡复制，也不能推断任意字节模式都表示合法的值，空指针与浮点零都不应从全零字节一概推断。需要值初始化时用花括号。
