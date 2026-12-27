`<climits>` 头文件定义了 C++ 中各种**整数类型的极限值**（最大值、最小值、位数等），都是宏定义。

| 宏定义           | 含义                          | 典型值 (32 位系统)         |
| ------------- | --------------------------- | -------------------- |
| `CHAR_BIT`    | `char` 类型的位数                | 8                    |
| `CHAR_MAX`    | `char` 类型的最大值               | 127 或 255            |
| `CHAR_MIN`    | `char` 类型的最小值               | -128 或 0             |
| `SCHAR_MAX`   | `signed char` 类型的最大值        | 127                  |
| `SCHAR_MIN`   | `signed char` 类型的最小值        | -128                 |
| `UCHAR_MAX`   | `unsigned char` 类型的最大值      | 255                  |
| `SHRT_MAX`    | `short` 类型的最大值              | 32767                |
| `SHRT_MIN`    | `short` 类型的最小值              | -32768               |
| `USHRT_MAX`   | `unsigned short` 类型的最大值     | 65535                |
| **`INT_MAX`** | **`int` 类型的最大值**            | **2147483647**       |
| **`INT_MIN`** | **`int` 类型的最小值**            | **-2147483648**      |
| `UINT_MAX`    | `unsigned int` 类型的最大值       | 4294967295           |
| `LONG_MAX`    | `long` 类型的最大值               | 2147483647           |
| `LONG_MIN`    | `long` 类型的最小值               | -2147483648          |
| `ULONG_MAX`   | `unsigned long` 类型的最大值      | 4294967295           |
| `LLONG_MAX`   | `long long` 类型的最大值          | 9223372036854775807  |
| `LLONG_MIN`   | `long long` 类型的最小值          | -9223372036854775808 |
| `ULLONG_MAX`  | `unsigned long long` 类型的最大值 | 18446744073709551615 |

虽然 `<climits>` 很常用，但 C++11 引入了更现代、类型安全的 `<limits>` 头文件：
```c++
#include <iostream> 
#include <limits>
using namespace std; 
int main() 
{ 
	cout << "int max: " << numeric_limits<int>::max() << endl; 
	cout << "int min: " << numeric_limits<int>::min() << endl; 
	cout << "long long max: " << numeric_limits<long long>::max() << endl;
	
	return 0; 
}
```
**优点**：类型安全、支持自定义类型、更符合 C++ 风格。
**缺点**：写起来稍微长一点。
