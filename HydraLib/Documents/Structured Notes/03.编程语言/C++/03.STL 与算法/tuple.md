# tuple 元组

## 是什么

`std::tuple` 是**异构固定大小值组**——pair 的 N 元泛化，`std::get<I>()` 按编译期下标取值。

## 基本用法

```cpp
#include <tuple>
auto t = std::make_tuple(1, 3.14, std::string("hp"));
std::get<0>(t) = 2;                       // 编译期下标，越界=编译错误
std::get<std::string>(t);                 // C++14 起可按类型取（类型须唯一）

int a; double b; std::string c;
std::tie(a, b, c) = t;                    // 解包（tie 占位 std::ignore 忽略）
auto [x, y, z] = t;                       // C++17 结构化绑定（推荐）

std::tuple<int,int,int> p1{1,2,3}, p2{1,2,4};
bool lt = p1 < p2;                        // 字典序比较，可直接进 map/set
```

## 常用工具

| 工具 | 作用 |
|---|---|
| `std::make_tuple(args...)` | 推导类型构造 |
| `std::tie(a,b,c)` | 构造引用元组，用于解包/比较键 |
| `std::tuple_cat(t1, t2)` | 拼接元组 |
| `std::tuple_size_v<T>` / `tuple_element_t<I,T>` | 编译期查询元信息 |
| `std::apply(f, t)` | 把元组展开为函数参数调用 |

## 与 struct 的取舍（面试点）

- **tuple 优点**：零样板、可比较、可哈希（C++ 配合 boost/自写）、泛型代码友好
- **struct 优点**：字段有名字（可读性/可维护性）、调试器友好、不会因插入字段导致全代码下标错位
- 工程结论：**跨函数边界/存进容器的数据一律 struct**；tuple 只在泛型模板内部、临时聚合时使用
- 多返回值优先结构化绑定 + struct，其次 tuple

## 追问预警

- `get<I>` 是编译期下标——运行期变量下标要用 switch 或 std::variant
- 结构化绑定不是引用，除非写 `auto& [x,y] = t`
- **游戏关联**：ECS 查询结果打包（entity, components...）、事件参数解包、多返回值（结果, 错误码）
