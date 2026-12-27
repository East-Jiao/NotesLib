# std::move 与移动语义

`<utility>` 中的 std::move 将表达式转换成相应的将亡值，真正如何处理资源由选中的构造函数或赋值运算符决定。只写 `std::move(x);` 并不会自动清空 x。具名的右值引用变量作为表达式仍是左值。

```cpp
#include <cassert>
#include <memory>
#include <string>
#include <utility>
int main() {
    auto p=std::make_unique<int>(7);
    auto q=std::move(p);
    assert(!p && *q==7);       // unique_ptr 明确保证源指针为空
    const std::string src="mesh";
    std::string dst=std::move(src); // 通常选中 const& 复制构造
    assert(src==dst);
}
```

## 移动后的约定
除另有规定，多数标准库类型的源对象处于有效但值未指定的状态。可析构、重新赋值，也可执行前置条件已经满足的操作。不要断言移走的 vector 必为空，访问 front 前先检查 empty。自定义类型遵守自己的契约。移动构造可能由编译器自动生成，类中声明析构函数等会影响隐式生成。

转发引用的模板参数要保留调用方值类别时用 `std::forward<T>(x)`。返回同类型具名局部量优先写 `return x;`，额外加 move 可能使 NRVO 失效。见 [[HydraLib/Documents/Structured Notes/03.编程语言/C++/02.生命周期与所有权/07.移动构造、资源句柄和异常保证|移动构造、资源句柄和异常保证]]。
