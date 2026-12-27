定义在头文件`<utility>`中，`pair` 实际上是一个 `struct`，其成员 `first` 和 `second` 都是公有成员，可以直接访问。

使用方法：
1. 初始化与赋值
```C++
pair<int,double> p1;   

pair<int,string> p2(1,"Hello");
pair<int,double> p3 = {2, 2.5};    //C++11列表初始化

auto p4 = make_pair(3, "hello");    //使用std::make_pair初始化
//p4的类型为pair<int,const char*>
auto p5 = make_pair(4, string("hello"));

pair<int,double> p6(p3);          //拷贝构造
pair<int,double> p7(move(p3));    //移动构造

p1 = p7;         //拷贝赋值
p1 = {1,1.5};    //列表赋值
p1 = make_pair(1,0.0);

//使用first/second访问成员
cout << p1.first << ' ' << p1.second << endl;
//输出1 0.0
```
注意：`make_pair` 会进行类型推导，通常用于简化代码。对于字符串字面量，建议用 `string` 避免悬垂指针

2. 比较
`pair` 重载了关系运算符，比较规则是**字典序**，先比较`first`，若相等再比较`second`
```C++
pair<int, int> a(1, 2), b(1, 3), c(2, 1);
cout << boolalpha;
cout << (a < b) << endl;   // true
cout << (a < c) << endl;   // true
```
这些运算符使得 `pair` 可用于 `map`、`set` 等关联容器作为键。

3. 交换
```C++
pair<int,string> x(1,"a"),y(2,"b");
x.swap(y);
//swap(x,y);    //C++11
```

