## 一、多态与虚函数

### 1.1 两种多态

**多态 = 同一个接口，不同的行为。** C++ 里有两种：

| 类型 | 绑定时机 | 实现机制 | 例子 |
| --- | --- | --- | --- |
| 编译期多态 | 编译期 | 函数重载、模板、CRTP | `std::max(a, b)`、`template <class T>` |
| 运行期多态 | 运行期 | 虚函数 + 继承 | `Base* p = new Derived; p->foo();` |

编译期多态由编译器在编译时选择具体函数或实例化模板，通常可以内联，没有运行期查找成本。运行期多态通过虚函数表在运行时决定调用哪个函数，支持“开放”的类型集合：新增派生类不需要修改调用方。

理解多态时要区分两个概念：
- **静态类型**：表达式在编译期已知的类型，例如 `Base* p` 的静态类型是 `Base*`。
- **动态类型**：对象在运行期的实际类型，例如 `p` 可能指向 `Derived`。
名字查找、重载决议、对象切片都看静态类型；虚函数分派看动态类型。

### 1.2 vtable 与 vptr

每个含虚函数的类（更准确地说，每个多态类）有一张**虚函数表（vtable）**，本质是一个函数指针数组，存放该类各个虚函数的地址。每个该类的对象内部有一个隐藏的**虚指针（vptr）**，指向所属动态类型的 vtable。

以 Itanium ABI（GCC/Clang 在 Linux/macOS 上使用）的单继承布局为例：
```text
Derived 对象
+----------------------+
| vptr                 | ---> Derived 的 vtable
+----------------------+
| Derived 的数据成员     |
+----------------------+

Derived 的 vtable（只读数据段）
+----------------------------------+
| offset-to-top                    |  vtable[-2]
| type_info*                       |  vtable[-1]
+----------------------------------+
| &Derived::f                      |  vtable[0]
| &Derived::~Derived (complete)    |  vtable[1]
| &Derived::~Derived (deleting)    |  vtable[2]
+----------------------------------+
```
具体布局由 ABI 决定，不是 C++ 标准的一部分。MSVC 的 vftable 布局与 Itanium ABI 不同：例如 RTTI 指针的位置、析构槽的数量和名称都不一样。上面的图只用于理解机制。

**vtable 的关键事实：**
1. **每个多态类一张 vtable**，不是每个对象一张；同类的所有对象共享同一张表。
2. **每个对象一个 vptr**。单继承、64 位下通常 8 字节，所以多态对象至少多出一个指针的大小；多继承时可能有多个 vptr，每个带虚函数的基类子对象各一个。
3. **vtable 在编译/链接期生成**，通常放在只读数据段（`.rodata` / `.rdata`），不在栈也不在堆。
4. **vptr 由构造函数写入**。构造和析构期间 vptr 会逐层切换，所以在这两个阶段调用虚函数不会多态（见 1.6）。
5. **虚调用 = 读 vptr + 按固定偏移读函数指针 + 间接调用**，这就是运行期多态的成本来源。

虚调用的过程：
```cpp
Base* p = new Derived;
p->foo();
```
1. 从 `p` 指向的对象中读出 vptr。
2. 从 vtable 的固定槽位读出 `foo` 的地址。
3. 间接调用该地址；在多继承或虚继承下，`this` 可能还需要调整（thunk）。
注意：vptr 不一定在对象偏移 0 处。多继承、虚继承和不同 ABI 都可能改变对象布局，不要在生产代码里假设固定偏移。

### 1.3 虚析构函数
**只要类可能通过基类指针 `delete`，基类析构函数就必须是 `virtual`。**
```cpp
struct Base {
    virtual ~Base() = default;
};

struct Derived : Base {
    ~Derived() override { /* 释放 Derived 的资源 */ }
};

Base* p = new Derived;
delete p;   // 正确：先 ~Derived，再 ~Base，最后 operator delete
```

如果 `~Base` 不是虚函数：
```cpp
struct Base {
    ~Base() = default;   // 非虚
};

struct Derived : Base {
    ~Derived() { /* 释放资源 */ }
};

Base* p = new Derived;
delete p;   // 未定义行为：通常只调用 ~Base，Derived 部分没有析构
```

通过基类指针删除非虚析构的派生对象是**未定义行为**，实际表现可能是派生类成员未释放、堆损坏或更隐蔽的资源泄漏。

**delete 的语义：** 如果析构函数是虚的，`delete p` 会通过 vtable 调到动态类型的 deleting destructor。它先执行完整析构（complete object destructor），再调用正确的 `operator delete`。
- Itanium ABI 中，虚析构占两个 vtable 槽：complete object destructor 和 deleting destructor。
- MSVC 的 vftable 通常只有一个析构槽，指向 scalar/vector deleting destructor。
- 两者的实现细节不同，但对外的语义一致：先析构完整对象，再释放内存。

**纯虚析构函数必须提供定义。** 派生类析构时会调用基类析构，没有定义会链接失败：
```cpp
struct Interface {
    virtual ~Interface() = 0;   // 纯虚：使 Interface 成为抽象类
};

Interface::~Interface() = default;   // 必须定义
```

**设计规则：**

| 场景 | 析构函数 |
| --- | --- |
| 多态基类，可能通过基类指针 `delete` | `public` + `virtual` |
| 多态基类，不打算通过基类指针 `delete` | `protected` + 非虚（阻止 `delete basePtr`） |
| 值类型、不打算被继承 | `public` 非虚，或把类标记 `final` |

不要给所有类都加虚析构。虚析构会让类成为多态类，对象多一个 vptr，还可能影响可平凡复制、标准布局等性质。

### 1.4 纯虚函数与抽象类
```cpp
struct Shape {
    virtual double area() const = 0;
    virtual ~Shape() = default;
};

struct Circle : Shape {
    explicit Circle(double r) : r_(r) {}
    double area() const override { return 3.14159 * r_ * r_; }

private:
    double r_;
};

// Shape s;                      // 错误：抽象类不能实例化
Shape* p = new Circle(1.0);      // 可以持有抽象基类的指针
```
- 含至少一个纯虚函数的类是**抽象类**，不能创建对象；但可以有构造函数、析构函数、数据成员和非虚函数。
- 派生类必须实现**所有**纯虚函数（包括从更上层继承来的）才能实例化；否则派生类仍然是抽象类。
- 抽象类常用于定义**接口**：一组纯虚函数加一个虚析构函数。

**纯虚函数可以有定义。** `= 0` 的含义是“这个类抽象，派生类必须覆盖”，不是“这个函数没有实现”。定义必须写在类外：
```cpp
struct Base {
    virtual void f() = 0;
};

void Base::f() {
    // 默认实现
}
```

派生类可以通过限定名调用这个默认实现：
```cpp
struct Derived : Base {
    void f() override {
        Base::f();   // 显式调用基类的默认实现
        // ...
    }
};
```

但通过 `Base*` 或 `Base&` 的普通虚调用仍然分派到派生类的覆盖版本；`Base::f()` 是静态绑定，不参与虚分派。

纯虚析构函数是例外：它必须有定义，否则派生类析构时链接失败（见 1.3）。另外，在构造函数或析构函数中调用纯虚函数是未定义行为（见 1.6），即使该纯虚函数有定义。

### 1.5 override 与 final
```cpp
struct Base {
    virtual void f(int);
    virtual void g() const;
};

struct Derived : Base {
    void f(int) override;    // 正确：签名匹配
    void g() override;       // 错误：缺少 const，不是覆盖
};
```
- `override` 要求函数确实覆盖基类的虚函数。签名必须匹配：函数名、参数类型、cv 限定（`const`/`volatile`）、引用限定（`&`/`&&`）。返回类型必须相同，或者是**协变**返回类型（返回基类/派生类的指针或引用）
	- 协变必须返回指针或引用，按值返回可能涉及切片；
	- 派生类返回的必须是基类的公有派生类；
	- 不能跨private或protected继承；
	- 要对const或volatile兼容
- 没有 `override` 时，写错签名通常不会报错，只是“多了一个新函数”，运行时行为不符合预期；如果基类函数是纯虚的，派生类会因此仍是抽象类，错误可能要到实例化时才暴露。
- `override` 把这类错误变成编译错误，是现代 C++ 的默认写法。
- `override` 隐含 `virtual`；可以写 `virtual void f() override`，也可以省略 `virtual`。

**`final`：禁止进一步覆盖或继承。**
```cpp
struct A {
    virtual void f() final;   // 派生类不能再覆盖 f
};

struct B final : A {};        // B 不能被继承
```
- `final` 只能用于虚函数或类。用于函数时，阻止派生类覆盖；用于类时，阻止继承。
- `final` 不仅表达设计意图，还能给编译器更多信息，帮助去虚化（devirtualization）和内联

### 1.6 构造/析构期间调用虚函数：不会多态
```cpp
struct Base {
    Base() { foo(); }
    virtual void foo() { std::cout << "Base::foo\n"; }
};

struct Derived : Base {
    void foo() override { std::cout << "Derived::foo\n"; }
};

Derived d;   // 输出 Base::foo
```
**原因：** 构造 `Base` 子对象时，`Derived` 部分还没有构造，vptr 指向 `Base` 的 vtable（更准确地说，是构造该子对象时使用的 vtable）。虚调用只会调到当前层。等 `Derived` 的构造函数开始执行时，vptr 才切换到 `Derived` 的 vtable。

析构时顺序相反：
1. 先执行 `~Derived` 的函数体，此时 vptr 仍指向 `Derived` 的 vtable。
2. `~Derived` 函数体结束后，vptr 切回 `Base` 的 vtable。
3. 再执行 `~Base`。在 `~Base` 中调用虚函数只会到 `Base` 的版本。

**如果调用的是纯虚函数，则是未定义行为。** 常见表现是运行时输出 `pure virtual method called` 并终止（调用到 `__cxa_pure_virtual` 一类的占位函数）。即使纯虚函数有定义，标准仍然把构造/析构期间对它的虚调用规定为未定义行为

**实践建议：**
- 构造函数和析构函数里不要调用虚函数
- 需要构造后初始化时，用非虚的私有辅助函数，或把所需信息作为参数传入
- 如果确实需要多态初始化，考虑工厂函数加两阶段构造；但两阶段构造会留下半初始化对象，优先让构造函数完成全部初始化
- 调用其他已经完整构造的对象的虚函数是安全的；限制只针对正在构造/析构的对象

### 1.7 对象切片（object slicing）

```cpp
struct Animal {
    virtual void speak() const;
};

struct Dog : Animal {
    void speak() const override;
    std::string name;
};

void takeByValue(Animal a);   // 按值传参

Dog d;
takeByValue(d);               // d 被切片：只拷贝 Animal 子对象，Dog 部分丢失

Animal a = d;                 // 同样切片
std::vector<Animal> v;
v.push_back(d);               // 切片
```
- 按值传递、按值赋值、把派生对象放进 `std::vector<Base>`，都只拷贝静态类型部分的子对象。派生类的数据成员和覆盖行为都丢失。
- 切片后对象的动态类型就是 `Base`，虚调用不会再分派到 `Dog::speak`。
- **多态必须通过指针或引用：**
```cpp
void takeByRef(const Animal& a);   // 不切片
void takeByPtr(const Animal* a);   // 不切片
```
- 容器要存多态对象时，存 `std::unique_ptr<Base>`（独占所有权）或 `std::shared_ptr<Base>`（共享所有权），不要存 `Base` 值。
- 异常处理 `catch (Base e)` 也会切片；应写 `catch (const Base& e)`。
- 如果只需要引用语义、不想转移所有权，可以用 `std::reference_wrapper<Base>`，但要自己保证被引用对象存活。

切片本质上是“值语义”与“多态”冲突的结果：值拷贝不知道动态类型，也不拥有派生部分。

### 1.8 名字隐藏（name hiding）
这是 C++ 名字查找的规则，不是虚函数分派的问题。
```cpp
struct Base {
    void f(int);
    void f(double);
    virtual void g(int);
};

struct Derived : Base {
    void f(const std::string&);   // 新函数，不是重载
    void g(int) override;         // 覆盖
};

Derived d;
d.f(42);          // 错误：Derived::f 隐藏了 Base::f(int) 和 Base::f(double)
d.f("hello");     // 正确：调用 Derived::f(const std::string&)
```
**规则：在派生类作用域中一旦找到同名成员，名字查找就停止，不会继续到基类。** 隐藏看的是“名字”，不是签名。所以派生类只要声明了 `f`，基类所有名为 `f` 的重载都不可见，即使参数类型完全不同。

重载决议发生在名字查找之后。查找只找到 `Derived::f`，自然无法选到 `Base::f(int)`。这和 `virtual` 无关：即使基类函数是虚函数，隐藏仍然发生在编译期的名字查找阶段。

**修复：用 `using` 声明把基类名字引入派生类作用域。**
```cpp
struct Derived : Base {
    using Base::f;                 // 把 Base::f 的所有重载带入
    void f(const std::string&);
};

d.f(42);          // 现在可以：Base::f(int)
d.f(3.14);        // Base::f(double)
```
`using Base::f;` 后，基类重载和派生类函数像在同一作用域一样参与重载决议。`using` 声明可以放在 `public`、`protected` 或 `private` 区，导入名字的访问权限由该声明所在区的访问说明符决定。

也可以用限定调用绕过隐藏：
```cpp
d.Base::f(42);                       // 显式限定，静态绑定
static_cast<Base&>(d).f(42);         // 通过基类引用调用
```
但限定调用可读性差，而且会抑制虚分派（`d.Base::f(42)` 是静态绑定）；通过基类引用的调用则仍然保留虚分派。通常不如 `using` 清晰。

**隐藏、覆盖、重载的区别：**

| 概念 |         签名要求         |    绑定时机    |               效果               |
|:----:|:------------------------:|:--------------:|:--------------------------------:|
| 隐藏 |       无，只看名字       | 编译期名字查找 | 基类同名成员在派生类作用域不可见 |
| 覆盖 | 必须匹配（协变返回除外） | 运行期 vtable  |         派生类提供新实现         |
| 重载 |   同一作用域、参数不同   | 编译期重载决议 |        同名函数按实参选择        |

覆盖和隐藏不是互斥的：一个签名匹配的派生类函数既是覆盖，也在派生类作用域隐藏基类同名函数。区别在于你从哪个静态类型调用、以及是否发生动态分派。
```cpp
Derived d;
Base& b = d;

d.g(1);   // 直接调用 Derived::g
b.g(1);   // 静态类型是 Base，名字查找在 Base 作用域；g 是虚函数，动态分派到 Derived::g
```
通过基类指针或引用调用时，编译器只知道静态类型 `Base`，所以在 `Base` 的作用域里查找；如果签名匹配且函数是虚的，再在运行期分派到派生类的覆盖版本。

**其他要点：**
- 隐藏也适用于数据成员、类型别名和嵌套类型，不只是成员函数。
- 即使基类成员是 `public`，只要被隐藏，直接通过派生类对象访问就会失败；访问控制是在名字查找之后才检查的。
- 常见坑：派生类写了一个参数类型略有不同的“覆盖”，实际是隐藏。加 `override` 可以让编译器发现。
- 如果派生类需要扩展重载集合，显式写 `using Base::f;`；如果不希望基类重载被看到，就不要写，并在注释中说明意图。
- 设计上，与其在派生类里制造同名重载，不如给函数起不同的名字，或使用 NVI（见 1.13），从根源上避免隐藏问题。

### 1.9 查看虚函数表
vtable 布局不是 C++ 标准的一部分，而是 ABI 实现细节。下面的方法用于学习和调试，不要在业务代码里依赖布局。

**编译期查看类布局：**
```bash
# Clang：打印 vtable 布局和记录布局
clang++ -Xclang -fdump-vtable-layouts -c test.cpp
clang++ -Xclang -fdump-record-layouts -c test.cpp

# GCC：打印类层次和 vtable
g++ -fdump-lang-class -c test.cpp        # GCC 8+
g++ -fdump-class-hierarchy -c test.cpp   # 旧版本

# MSVC：打印单个类/所有类的布局（含 vfptr、vftable 槽位）
cl /c /d1reportSingleClassLayoutDerived test.cpp
cl /c /d1reportAllClassLayout test.cpp
```

**运行时用 gdb 读 vptr：**
```bash
g++ -g -O0 -fno-inline test.cpp -o test
gdb ./test
```

```gdb
(gdb) info vtbl obj                 # 直接打印对象的 vtable
(gdb) ptype /o Derived              # 打印成员偏移和 vptr 位置
(gdb) p/x *(void**)&obj             # 读出对象的 vptr
(gdb) p/x *(void**)(*(void**)&obj)  # 读出 vtable 的第 0 个槽
(gdb) x/8a *(void**)&obj            # 以地址形式打印前 8 个槽
```
理解这几个表达式：
- `&obj` 是对象地址。
- `*(void**)&obj` 把对象起始处解释为 `void*`，得到 vptr。
- `*(void**)(*(void**)&obj)` 再解引用一次，得到 vtable 的第一个函数指针。
- `x/8a` 按地址格式打印连续 8 个槽位。

优化构建可能把虚调用去虚化，甚至把 vptr 优化掉；调试时用 `-O0 -fno-inline` 更可靠。

**静态查看符号：**
```bash
nm -C a.out | grep -i vtable
readelf -sW a.out | grep -i vtable
objdump -s -j .rodata --start-address=0x0 --stop-address=0x100 a.out   # 地址由 nm/readelf 得到
```
- Itanium ABI 的 vtable 符号名通常是 `_ZTV<类名>`；`vtable[-1]` 是 `type_info*`，`vtable[-2]` 是 offset-to-top。
- MSVC 的 vftable 符号和布局不同，用 `/d1report*` 最直接。
- `_ZTV` 是 vtable；`_ZTT` 是 VTT（virtual table table），用于虚继承的构造，不要混淆。

**在 C++ 代码里强行读 vptr（仅用于实验）：**
```cpp
void** vptr = *reinterpret_cast<void***>(&obj);
```
这依赖对象布局和严格别名规则，属于未定义行为，生产代码不要用。调试器或编译器 dump 更可靠。

另外，`-fsanitize=vptr`（UBSan 的一部分）可以在运行期检查非法的向下转型、构造/析构期间对 vptr 的不当使用等问题，适合调试。

### 1.10 虚调用的代价与去虚化
**代价：**
- **对象变大**：每个多态基类子对象一个 vptr；64 位下通常 8 字节，多继承可能更多。
- **调用是间接的**：读 vptr、读槽位、间接跳转；通常不能内联，优化空间受限。
- **间接分支难以预测**：紧密循环里出现多种动态类型时，分支预测失败会清空流水线。
- **vtable 本身通常很小且热点**，缓存命中率高；真正的开销更多来自“不能内联”和“目标不可预测”，而不是两次内存读取。

**去虚化（devirtualization）：** 编译器在能证明动态类型时，把间接调用改成直接调用甚至内联。
- 局部对象、`final` 类/函数、`final` 派生类、LTO 全局分析、PGO 投机去虚化。
- GCC 的 `-fdevirtualize`、`-fdevirtualize-speculatively`；Clang 也做类似优化。
- 这不是语言保证。不要为了可能去虚化而写晦涩代码；需要稳定低延迟时，用测量确认。

**替代方案：**
- **CRTP（奇异递归模板模式）**：编译期多态，无 vptr，可内联；代价是代码膨胀、类型必须在编译期已知。
```cpp
template <class Derived>
struct Base {
    void interface() {
        static_cast<Derived*>(this)->implementation();
    }
};

struct D : Base<D> {
    void implementation();
};
```
- **`std::variant` + `std::visit`**：封闭类型集合的值语义多态；无堆分配、无 vptr，但类型集合固定，`visit` 可能生成较大代码。
- **`std::function` / 函数指针**：类型擦除，适合回调；`std::function` 可能有堆分配和间接调用。
- **NVI**：保留虚函数，但把公共接口固定为非虚函数。

选择原则：类型集合开放、需要运行期替换，用虚函数；类型集合封闭、追求性能，用 `variant` 或 CRTP；跨模块 ABI 稳定，用虚接口加工厂。

### 1.11 多重继承与虚继承
**多重继承：**
```cpp
struct A { int a; virtual void fa(); };
struct B { int b; virtual void fb(); };
struct C : A, B { int c; };
```
- `C` 对象通常包含两个多态基类子对象，各有一个 vptr。
- `C*` 转 `B*` 时，编译器会调整指针地址（加上 `B` 子对象的偏移），不是简单的类型转换。反过来 `B*` 转 `C*` 也需要调整；如果实际对象不是 `C`，`static_cast` 的行为是未定义的，`dynamic_cast` 会做检查。
- 同名成员或函数可能产生歧义，需要 `c.A::fa()`、`c.B::fb()` 这样的限定。
- 通过其中一个基类指针删除对象时，析构函数必须是虚的；deleting destructor 需要先调整 `this`，再释放内存。

**菱形问题：**
```cpp
struct Base { int x; };
struct Left  : Base {};
struct Right : Base {};
struct Bottom : Left, Right {};   // 两份 Base::x，bottom.x 有歧义
```

非虚继承时，`Bottom` 有两个 `Base` 子对象，浪费空间且语义不清晰。虚继承让共享基类只出现一次：
```cpp
struct Left  : virtual Base {};
struct Right : virtual Base {};
struct Bottom : Left, Right {};   // 只有一份 Base
```
- 实现上，虚继承的类通常通过 vtable 中的虚基类偏移或单独的 vbptr 找到共享的虚基类子对象。`Bottom` 的对象布局包含一个共享的 `Base`，通常放在末尾。
- 构造顺序：虚基类最先（按声明顺序、深度优先），然后是非虚直接基类，再是成员，最后是构造函数体。**最派生类负责初始化虚基类**；中间类对虚基类的初始化会被忽略。
- 虚继承的指针转换和 `dynamic_cast` 更昂贵，对象也更大。除非确实需要共享基类，否则不要用。
- 常见的多重继承用法是“一个实现基类 + 多个纯接口”。接口类没有数据成员，有虚析构，可以避免菱形和数据歧义。

### 1.12 RTTI 与 dynamic_cast
- **RTTI（run-time type information）** 让程序在运行期查询动态类型；`typeid` 和 `dynamic_cast` 依赖它。
- `typeid(expr)`：对多态类型返回动态类型的 `std::type_info`；对非多态类型返回静态类型。`typeid(a) == typeid(b)` 判断的是“精确类型相同”，不是 is-a 关系。对空指针解引用做 `typeid(*p)` 会抛 `std::bad_typeid`。
- `dynamic_cast<T*>(p)`：安全的向下或交叉转换；失败返回 `nullptr`。`dynamic_cast<T&>(p)` 失败抛 `std::bad_cast`。
- 源类型必须是多态类型（至少有一个虚函数），否则编译错误。
- 向上转换（派生到基类）是静态的，几乎无开销；向下转换和交叉转换需要遍历继承层次，开销较大；虚继承的交叉转换更贵。
- `dynamic_cast` 不能用于非多态类型；`static_cast` 不做运行期检查，向下转换错误时是未定义行为。
- `-fno-rtti` 可以去掉 RTTI 数据、减小二进制，但会禁用多态类型的 `dynamic_cast` 和 `typeid`，并且要保证整个程序一致编译。

**设计建议：** 优先用虚函数表达行为差异；只有在确实需要“按类型分支”时才用 RTTI，并尽量把分支集中在一处。类型集合封闭时，`std::variant` + `std::visit` 通常比 `dynamic_cast` 链更清晰、更快。

### 1.13 设计建议：NVI 与接口
**NVI（Non-Virtual Interface）：公共接口非虚，虚函数私有。**
```cpp
class Base {
public:
    void process() {             // 公共、非虚：固定流程
        pre_check();
        do_process();            // 调用私有虚函数
        post_check();
    }

    virtual ~Base() = default;

private:
    virtual void do_process() = 0;   // 派生类覆盖的钩子
};

class Derived : public Base {
private:
    void do_process() override { /* ... */ }
};
```
- 公共接口非虚，基类可以在调用前后统一做检查、加锁、日志、缓存；派生类不能绕过这些逻辑。
- 私有虚函数可以被派生类覆盖（覆盖不要求访问权限），但派生类不能直接调用它；基类保留调用权。
- 如果派生类需要调用基类实现，把钩子设为 `protected` 虚函数。
- 性能：内联的转发函数通常会被优化掉，不增加实际开销。
- 析构函数是例外：多态基类用 `public virtual`；不打算多态删除时用 `protected` 非虚。

**其他建议：**
- 多态基类：虚析构 + `override` + 必要时 `final`。
- 接口尽量小、职责单一；避免“胖接口”强迫派生类实现无关函数。
- 优先组合而非继承；继承表达 is-a，且基类必须为派生类设计（虚析构、文档化的契约）。
- 不要把虚函数当作“配置开关”；那是数据或策略对象的职责。
- 构造/析构中不要调用虚函数；不要在构造函数里调用只有派生类才能完成的操作。
- 需要值语义的多态时，考虑类型擦除（`std::function`、`std::any`、自定义 wrapper）或 `std::variant`。

## 二、文件、句柄与 RAII
### 2.1 C 风格：FILE*
```cpp
#include <cstdio>

std::FILE* fp = std::fopen("data.txt", "r");
if (!fp) {
    std::perror("fopen");
    return;
}

char buf[256];
while (std::fgets(buf, sizeof buf, fp)) {
    std::fputs(buf, stdout);
}

if (std::ferror(fp)) {
    std::perror("read");
}
std::fclose(fp);   // 必须手动关闭
```
- `fopen` 模式：`"r"` 读、`"w"` 写（截断）、`"a"` 追加、`"r+"` 读写、`"w+"` 读写截断、`"a+"` 读写追加；加 `"b"` 表示二进制模式（Windows 上避免 CRLF 转换）。
- `fgets` 最多读 `size - 1` 个字符，遇到换行或 EOF 停止，并保留换行符。
- `fclose` 会 flush 缓冲区；应检查返回值。
- 问题：
  - 忘记 `fclose`，文件句柄泄漏。
  - 中途 `return` 或抛异常，跳过 `fclose`。
  - 每个返回值都要手动检查，容易漏。
- 这就是典型的“需要 RAII 包装”的场景：
```cpp
#include <cstdio>
#include <memory>

struct FileCloser {
    void operator()(std::FILE* fp) const noexcept {
        if (fp) {
            std::fclose(fp);
        }
    }
};

using FilePtr = std::unique_ptr<std::FILE, FileCloser>;

FilePtr fp(std::fopen("data.txt", "r"));
if (!fp) {
    // 打开失败
}
```
- `FILE*` 自带用户态缓冲；`fflush(fp)` 把缓冲写到内核，`fclose` 会 flush。`fflush` 不保证数据落到磁盘。

### 2.2 C++ 风格：fstream
```cpp
#include <fstream>
#include <string>

{
    std::ifstream in("data.txt");   // 构造时打开
    if (!in) {                      // 打开失败
        return;
    }
    std::string line;
    while (std::getline(in, line)) {
        // 使用 line
    }
}   // 离开作用域，in 析构，自动关闭
```

三种流：

| 类 | 用途 | 默认 openmode |
| --- | --- | --- |
| `std::ifstream` | 读文件 | `in` |
| `std::ofstream` | 写文件 | `out`（会截断） |
| `std::fstream` | 读写 | `in` + `out` |

**关键点：**
- 构造时打开，析构时关闭，标准 RAII。
- 支持 `<<`/`>>`、`std::getline`，和 `iostream` 风格一致。
- 打开失败默认不抛异常，而是设置 `failbit`；用 `in.is_open()`、`if (in)` 或 `in.fail()` 检查。
- 需要异常时显式开启：
```cpp
std::ifstream in;
in.exceptions(std::ios::failbit | std::ios::badbit);

try {
    in.open("data.txt");
} catch (const std::ios_base::failure& e) {
    // 打开失败
}
```
- 可以 `.close()` 手动提前关闭；析构也会关闭并 flush，但**析构函数无法报告错误**。对可靠性要求高的写入，显式 `flush()`/`close()` 后检查状态。
- 支持移动（C++11 起），不支持拷贝；可以作为返回值。
- 文本模式 vs 二进制模式：Windows 上文本模式会把 `\n` 转成 `\r\n`；处理二进制数据（图片、序列化）时用 `std::ios::binary`。
- `>>` 跳过空白并解析格式化数据；`std::getline` 读整行、保留空格、丢弃分隔符。混用时注意残留的换行符，必要时 `ignore()`。
- `seekg`/`tellg` 用于输入定位，`seekp`/`tellp` 用于输出定位；读到 EOF 后要 `clear()` 才能继续 seek。
- `flush()` 只把数据交给操作系统；要确保落盘，POSIX 用 `fsync(fileno(...))`，Windows 用 `FlushFileBuffers`，标准库没有可移植接口。

追加模式：
```cpp
std::ofstream out("log.txt", std::ios::app);
if (!out) {
    // 打开失败
}
out << "hello\n";
```

### 2.3 从文件到系统调用

```text
你的代码
   │
   ├─ std::fstream（格式化、streambuf、locale）
   │       │
   ├─ FILE*（C 标准库缓冲）
   │       │
   └─ 系统调用：open / read / write / close（POSIX）
                CreateFile / ReadFile / WriteFile / CloseHandle（Windows）
                        │
                     内核页缓存
                        │
                      磁盘/设备
```

- 每一层都是对下一层的缓冲或 RAII 封装。
- `fstream` 的 `filebuf` 有用户态缓冲区；`FILE*` 也有；内核还有页缓存。一次 `write` 返回成功不等于数据已经落盘。
- 理解“打开资源 -> 使用 -> 关闭”这条链，就理解了文件操作的本质；RAII 只是把“关闭”绑定到对象析构。

### 2.4 句柄
**句柄是操作系统发给进程的一个编号或凭证，用来代表某个内核对象。** 用户程序不直接操作内核对象，而是拿着句柄请求内核操作。

为什么需要句柄：
- **安全**：用户程序不能直接改内核数据结构，只能通过句柄请求内核操作。
- **抽象**：同一个句柄接口可以代表文件、socket、管道、设备等。
- **隔离**：进程 A 的句柄不能被进程 B 直接使用；句柄表是每进程的。

两种主流句柄：

| 平台 | 句柄类型 | 例子 | 关闭 |
| --- | --- | --- | --- |
| Unix/Linux | 文件描述符 `int` | `open` 返回 `fd` | `close(fd)` |
| Windows | `HANDLE`（不透明值，通常是指针大小） | `CreateFile` 返回 `HANDLE` | `CloseHandle` |

- Unix 下“一切皆文件”：文件、socket、管道、终端都用 `int fd` 表示；0、1、2 分别是 stdin、stdout、stderr。
- Windows 的 `HANDLE` 是内核对象句柄，不一定是文件；`CreateFile` 失败返回 `INVALID_HANDLE_VALUE`（通常是 `(HANDLE)-1`），不是 `nullptr`，检查方式不同。
- 句柄是有限资源：POSIX 用 `ulimit -n` / `RLIMIT_NOFILE` 限制每进程 fd 数；Windows 也有每进程句柄表上限（受内核内存和配额影响）。**句柄泄漏和内存泄漏一样严重。**
- `fork` 后子进程会继承 fd；`exec` 时默认保留，除非设置 `FD_CLOEXEC`。Windows 句柄需要显式设置可继承，否则不会被子进程继承。继承可能意外延长资源生命周期。
- 不要重复关闭同一个句柄；关闭后继续使用是未定义行为。

**标准库和常见 RAII 包装：**

| 资源 | RAII 包装 |
| --- | --- |
| 堆内存 | `std::unique_ptr` / `std::shared_ptr` |
| 文件 | `std::fstream`；`FILE*` 需自定义 deleter |
| 互斥锁 | `std::lock_guard` / `std::unique_lock` / `std::scoped_lock` |
| 线程 | `std::jthread`（C++20）；`std::thread` 需手动 join/detach |
| POSIX fd | 自定义 deleter 的 `unique_ptr`，或项目内的 `FileDescriptor` 类 |
| Windows HANDLE | 自定义 deleter 的 `unique_ptr` |
| 网络 socket | 标准库没有；Boost.Asio 等 |
| 动态库 | 标准库没有；`dlopen` / `LoadLibrary` 需自己包 |

POSIX fd 的 RAII 通常写成一个只支持移动的小类，比 `unique_ptr<int>` 语义更清楚：
```cpp
#include <unistd.h>

class FileDescriptor {
public:
    explicit FileDescriptor(int fd = -1) noexcept : fd_(fd) {}

    ~FileDescriptor() {
        if (fd_ >= 0) {
            ::close(fd_);
        }
    }

    FileDescriptor(const FileDescriptor&) = delete;
    FileDescriptor& operator=(const FileDescriptor&) = delete;

    FileDescriptor(FileDescriptor&& other) noexcept : fd_(other.release()) {}

    FileDescriptor& operator=(FileDescriptor&& other) noexcept {
        if (this != &other) {
            reset(other.release());
        }
        return *this;
    }

    int get() const noexcept { return fd_; }

    int release() noexcept {
        int fd = fd_;
        fd_ = -1;
        return fd;
    }

    void reset(int fd = -1) noexcept {
        if (fd_ >= 0) {
            ::close(fd_);
        }
        fd_ = fd;
    }

private:
    int fd_;
};
```

### 2.5 std::filesystem（C++17）
`<filesystem>` 提供可移植的路径和目录操作，但不负责文件内容读写。
```cpp
#include <filesystem>
#include <iostream>

namespace fs = std::filesystem;

int main() {
    fs::path p = "data";
    p /= "log.txt";                      // 路径拼接

    if (fs::exists(p)) {
        std::cout << p << " size = " << fs::file_size(p) << '\n';
    }

    for (const auto& entry : fs::directory_iterator("data")) {
        std::cout << entry.path() << '\n';
    }

    fs::create_directories("output/sub");
    fs::rename("old.txt", "new.txt");
    fs::remove("new.txt");
    fs::remove_all("output");            // 递归删除，谨慎使用
}
```
- `fs::path` 不是字符串；需要时用 `.string()`、`.wstring()` 或 `.u8string()` 转换。
- `directory_iterator` 的遍历顺序未指定；需要排序时自己收集后排序。
- 每个可能失败的操作都有抛异常版本和 `std::error_code` 版本：
```cpp
std::error_code ec;
auto size = fs::file_size(p, ec);
if (ec) {
    // 处理错误
}
```
- `fs::remove` 只能删除空目录或单个文件；递归删除用 `fs::remove_all`。
- `directory_options::skip_permission_denied` 可以在遍历时跳过无权限目录。
- 文件内容仍然用 `fstream`（或平台 API）；`filesystem` 只处理路径、属性和目录结构。

## 三、进程与线程
### 3.1 进程
**进程 = 一个正在运行的程序实例。** 操作系统为它分配：
- 独立的虚拟地址空间：代码段、数据段、堆、栈、共享库映射等。
- 文件描述符表或句柄表：打开的文件、socket、管道等。
- 进程 ID（PID）、父进程 ID（PPID）。
- 寄存器状态、程序计数器、栈指针。
- 信号处理设置、环境变量、当前工作目录、用户和权限信息。

隔离：
```text
进程 A                     进程 B
+----------------+         +----------------+
| 地址空间 A      |         | 地址空间 B      |
| 代码/数据/堆/栈  |         | 代码/数据/堆/栈  |
| 文件描述符表     |         | 文件描述符表     |
+----------------+         +----------------+
        ↑                          ↑
        └────── 内核 ──────────────┘
```

- A 的普通变量 B 访问不到；A 崩溃（段错误）通常不影响 B。
- 通信必须通过 IPC：管道、socket、共享内存、文件、信号、消息队列等。
- 隔离的代价是创建/切换开销和通信复杂度。

### 3.2 进程的创建（Unix 视角）

```cpp
#include <unistd.h>
#include <sys/wait.h>

pid_t pid = fork();          // 复制当前进程
if (pid == -1) {
    // 创建失败
} else if (pid == 0) {
    // 子进程：替换成新程序
    execl("/bin/ls", "ls", "-l", nullptr);
    _exit(127);              // exec 失败
} else {
    // 父进程：pid 是子进程 ID
    int status = 0;
    waitpid(pid, &status, 0);   // 等待子进程结束并回收
}
```

- **`fork`**：复制当前进程，返回两次：父进程得到子进程 PID，子进程得到 0。
- 现代 Unix 的 `fork` 使用**写时复制（copy-on-write）**：只复制页表，物理页在写入时才复制。子进程立即 `exec` 时，实际拷贝的页很少，开销比传统“复制整个地址空间”小得多。
- **`exec`**：用新程序替换当前进程的代码、数据和堆栈；成功时不返回，PID 不变。打开的文件描述符默认保留，除非设置 `FD_CLOEXEC`。
- **`wait` / `waitpid`**：父进程等待子进程结束并回收其退出状态。不回收会留下僵尸进程（zombie）。父进程先退出、子进程还在运行，则子进程成为孤儿，被 init 或 subreaper 收养。
- `fork` 在多线程程序中很危险：子进程只复制调用 `fork` 的线程，其他线程持有的锁状态可能不一致；`fork` 与 `exec` 之间只能调用 async-signal-safe 函数。
- Windows 没有 `fork`，用 `CreateProcess` 直接创建新进程；`CreateProcess` 同时完成“创建进程 + 加载程序”，没有 fork/exec 的分离。
- `posix_spawn` 是 fork+exec 的可移植封装，适合“创建后立即执行新程序”的场景，在多线程或内存受限环境中更安全。
- `vfork` 是历史优化，现代系统上因为 COW 已经没有优势，且约束多，不应使用。

### 3.3 进程的代价

- **创建慢**：复制页表、创建内核结构；即使有 COW，也比线程重。
- **切换慢**：切换地址空间、刷新 TLB、换页表。
- **通信复杂**：需要 IPC，涉及内核拷贝或共享内存同步。
- **隔离强**：一个进程崩溃通常不影响其他进程。

所以需要更轻量的执行单元：线程。

### 3.4 线程

**线程 = 进程内的一个执行流。** 一个进程可以有多个线程，它们共享进程的地址空间，但各自有独立的：

- **栈**：每个线程一个栈，存放局部变量、函数调用帧。
- **寄存器状态**：程序计数器、栈指针、通用寄存器。
- **线程 ID**。
- **线程局部存储（TLS）**。
- **信号掩码**（POSIX 中每个线程有自己的信号掩码）。

共享的：

- 代码段、数据段、堆。
- 全局变量、静态变量。
- 打开的文件、socket。
- 当前工作目录、进程环境等。

```text
进程
+--------------------------------------+
| 代码段 / 数据段 / 堆（所有线程共享）    |
+--------------------------------------+
| 线程 1        | 线程 2        | 线程 3  |
| 独立栈         | 独立栈         | 独立栈   |
| 独立寄存器      | 独立寄存器      | 独立寄存器|
+--------------------------------------+
```

### 3.5 进程 vs 线程

| 维度 | 进程 | 线程 |
| --- | --- | --- |
| 地址空间 | 独立 | 共享 |
| 创建/切换开销 | 大 | 小 |
| 通信 | 需要 IPC | 直接读写共享内存 |
| 隔离性 | 强，一个崩溃通常不影响其他 | 弱，一个线程崩溃通常导致整个进程终止 |
| 数据安全 | 天然隔离 | 需要同步（mutex、atomic 等） |
| 资源拥有 | 拥有地址空间、fd 表 | 共享进程资源 |

一句话：**线程是“共享地址空间的执行流”，省了隔离，也丢了安全。**

### 3.6 std::thread 与 std::jthread

```cpp
#include <thread>
#include <iostream>

void hello() {
    std::cout << "hello from thread\n";
}

int main() {
    std::thread t(hello);   // 启动线程
    t.join();               // 等待线程结束
}
```

- `std::thread` 析构时如果仍 `joinable()`（既没 join 也没 detach），调用 `std::terminate()`。
- `join()`：等待线程结束；`detach()`：让线程在后台独立运行，之后不能再 join。
- `std::thread` 是 move-only，不能拷贝。
- 参数默认按值拷贝或移动到线程的内部存储；需要引用时用 `std::ref`，但要保证被引用对象在线程结束前存活。
- 线程函数抛出的异常如果没有在线程内捕获，会调用 `std::terminate()`；线程函数应自己捕获并处理异常。
- `std::thread::hardware_concurrency()` 返回硬件并发提示值，可能为 0，不保证准确。

C++20 的 `std::jthread`：

```cpp
#include <thread>
#include <stop_token>

{
    std::jthread t([](std::stop_token st) {
        while (!st.stop_requested()) {
            // 做一小段工作
        }
    });
}   // 析构：request_stop()，然后 join()
```

- 析构时如果 `joinable()`，先 `request_stop()`，再 `join()`；不会 terminate。
- 线程函数第一个参数是 `std::stop_token` 时，jthread 自动传入。
- 停止是**协作式**的：线程必须检查 `stop_requested()`，或使用 `stop_callback` 唤醒阻塞等待；不检查就可能永远不结束，析构会一直阻塞。
- 适合“后台线程 + 明确停止”的场景；不是所有线程都需要停止令牌。

### 3.7 数据竞争与 C++ 内存模型

```cpp
int counter = 0;

void increment() {
    for (int i = 0; i < 100000; ++i) {
        ++counter;   // 数据竞争
    }
}

int main() {
    std::thread t1(increment);
    std::thread t2(increment);
    t1.join();
    t2.join();
    std::cout << counter;   // 结果不确定
}
```

- `++counter` 不是原子操作，通常编译成“读 -> 加 -> 写”三条指令；两个线程可能交错，导致丢失更新。
- 更严重的是：**数据竞争在 C++ 标准中是未定义行为**，不只是“结果偏小”。编译器可以把 `counter` 缓存在寄存器里，或做其他优化，结果可能是任意值。
- 数据竞争的定义：两个线程访问同一内存位置，至少一个是写，且不是原子操作，也没有 happens-before 关系。

修复方式一：互斥锁。

```cpp
#include <mutex>

std::mutex mtx;
int counter = 0;

void increment() {
    for (int i = 0; i < 100000; ++i) {
        std::lock_guard<std::mutex> lock(mtx);
        ++counter;
    }
}
```

修复方式二：原子操作。

```cpp
#include <atomic>

std::atomic<int> counter{0};

void increment() {
    for (int i = 0; i < 100000; ++i) {
        counter.fetch_add(1, std::memory_order_relaxed);
    }
}
```

- 对于单纯计数，`memory_order_relaxed` 足够：只保证原子性，不建立跨线程顺序。
- 如果原子变量用于“发布数据”（一个线程写数据，另一个线程读标志），需要 release/acquire 或 seq_cst。
- `volatile` 不是同步工具；它只阻止编译器优化对该变量的访问，不提供原子性和内存序。`volatile` 用于内存映射 I/O、信号处理等特殊场景。
- `std::atomic<T>` 要求 `T` 可平凡复制；`std::atomic<bool>`、`std::atomic<int>`、`std::atomic<T*>` 常用；`std::atomic_flag` 是最简单的原子布尔。
- 原子操作不一定是无锁的；用 `is_lock_free()` 查询，`std::atomic<T>::is_always_lock_free` 是编译期常量。

**happens-before 的常见来源：**

- 同一线程内的 sequenced-before。
- 互斥锁的 unlock synchronizes-with 后续同一锁的 lock。
- 原子 release 操作 synchronizes-with 读取该值的 acquire 操作。
- 线程创建：父线程在 `std::thread` 构造前的操作 happens-before 新线程的执行。
- 线程 join：子线程结束前的操作 happens-before `join()` 返回。
- 条件变量的 notify/wait 配合互斥锁建立顺序。

**内存序简表：**

| memory_order | 含义 | 典型用途 |
| --- | --- | --- |
| `relaxed` | 只保证原子性，不保证跨线程顺序 | 计数器、统计 |
| `acquire` | 读操作；后续读写不能重排到它之前 | 读取“发布”的数据 |
| `release` | 写操作；之前的读写不能重排到它之后 | 发布数据 |
| `acq_rel` | 同时具有 acquire 和 release 语义 | read-modify-write |
| `seq_cst` | 最强，所有 seq_cst 操作有单一全局顺序 | 默认，简单但可能较慢 |

- 默认 `std::atomic` 操作是 `seq_cst`；不确定时用默认值，确定瓶颈后再放宽。
- 不要用 `memory_order_relaxed` 做同步；它不建立 happens-before。
- 数据竞争检测：ThreadSanitizer（`-fsanitize=thread`）能发现多数数据竞争，但不是形式化证明。

### 3.8 同步原语与常见问题

**互斥锁：**

| 类型 | 说明 |
| --- | --- |
| `std::mutex` | 基本互斥锁，不可递归 |
| `std::recursive_mutex` | 同一线程可重复加锁；通常是设计问题的信号 |
| `std::timed_mutex` | 支持 `try_lock_for` / `try_lock_until` |
| `std::shared_mutex`（C++17） | 读写锁：共享/独占 |
| `std::shared_timed_mutex`（C++14） | 带超时的读写锁 |

**RAII 锁：**

| 类型 | 说明 |
| --- | --- |
| `std::lock_guard` | 构造加锁、析构解锁；不能提前解锁，不可移动 |
| `std::unique_lock` | 可移动、可提前 unlock/relock；条件变量需要它 |
| `std::scoped_lock`（C++17） | 可同时锁多个互斥量，内部用死锁避免算法 |
| `std::shared_lock`（C++14/17） | 共享所有权锁，配合 `shared_mutex` |

```cpp
std::mutex m;
{
    std::lock_guard<std::mutex> lock(m);
    // 临界区
}   // 自动解锁
```

- 不要手动 `lock()`/`unlock()`；异常路径会漏解锁。
- 临界区尽量短；不要在持锁时调用未知代码、I/O 或可能阻塞的操作。
- 锁的粒度要合适：太粗降低并发，太细增加开销和死锁风险。

**条件变量：**

```cpp
#include <condition_variable>
#include <mutex>
#include <queue>

std::mutex m;
std::condition_variable cv;
std::queue<int> q;

void producer() {
    {
        std::lock_guard<std::mutex> lock(m);
        q.push(42);
    }
    cv.notify_one();
}

void consumer() {
    std::unique_lock<std::mutex> lock(m);
    cv.wait(lock, [] { return !q.empty(); });   // 谓词形式，处理虚假唤醒
    int value = q.front();
    q.pop();
}
```

- `wait(lock, pred)` 等价于 `while (!pred()) wait(lock);`，能处理虚假唤醒（spurious wakeup）。
- 修改谓词所依赖的状态时必须持有同一把互斥锁，否则可能丢失唤醒（lost wakeup），导致永久阻塞。
- `notify_one` 唤醒一个等待者，`notify_all` 唤醒全部；通知可以在解锁后做，减少等待者被立刻阻塞的概率。
- `condition_variable` 要求 `unique_lock<std::mutex>`；`condition_variable_any` 可以配合任意锁，但开销更大。
- C++20 还提供 `std::counting_semaphore`、`std::latch`、`std::barrier`，以及 `std::atomic<T>::wait/notify`，适合简单的计数或一次性同步。

**死锁：**

- 四个必要条件：互斥、持有并等待、不可抢占、循环等待。
- 常见避免方法：
  - 固定加锁顺序（全局锁序）。
  - 用 `std::scoped_lock` 或 `std::lock` 同时锁多个互斥量，内部使用死锁避免算法。
  - 避免嵌套锁；持锁时不要调用可能再次加锁的回调。
  - 用 `try_lock` 加退避，但要注意活锁。
  - 用锁层次（lock hierarchy）在调试期检查顺序违规。
- 死锁也可能来自条件变量使用错误、线程 join 顺序、future 等待自身等，不只是互斥锁。

**其他问题：**

| 问题 | 说明 | 应对 |
| --- | --- | --- |
| 数据竞争 | 并发读写同一内存，无同步 | mutex、atomic、ThreadSanitizer |
| 竞态条件 | 结果依赖执行顺序，逻辑层面的问题 | 设计阶段消除共享状态、原子操作、锁 |
| 死锁 | 线程互相等待对方持有的资源 | 固定锁序、`scoped_lock`、避免嵌套锁 |
| 活锁 | 线程不断重试但无法前进 | 随机退避、改变策略 |
| 饥饿 | 某线程长期抢不到资源 | 公平锁、限制优先级反转 |

- 数据竞争是“内存访问层面的未定义行为”；竞态条件是更广的概念，即使没有数据竞争也可能存在（例如检查后执行的时间窗）。
- 优先级反转：低优先级线程持有锁，高优先级线程等待，中等优先级线程抢占 CPU；可用优先级继承缓解。

### 3.9 thread_local 与伪共享

**`thread_local`：**

```cpp
thread_local int tls_counter = 0;   // 每个线程一份

void f() {
    ++tls_counter;                  // 只修改当前线程的副本
}
```

- 每个线程有独立实例；适合线程私有的缓存、错误状态、随机数生成器。
- 动态初始化的 `thread_local` 在该线程首次使用前初始化，线程退出时析构；有运行时开销。
- 不要用 `thread_local` 在任务之间传递数据；它不是共享内存。

**伪共享（false sharing）：**

- 两个线程分别写不同的变量，但这两个变量落在同一缓存行；缓存一致性协议让该行在核心之间反复失效和传输，性能下降。
- 解决：按缓存行对齐或填充，例如 `alignas(64)` 或 `std::hardware_destructive_interference_size`（C++17，值由实现定义）。

```cpp
struct alignas(64) PaddedCounter {
    std::atomic<int> value{0};
};
```

- 更详细的缓存层次、缓存行与 `perf c2c` 见 `CPP1.md`。

### 3.10 任务、future 与线程池

- 不应为每个任务创建一个线程：线程创建/销毁有成本，线程数超过硬件并发也不会更快。
- `std::async` + `std::future` 提供任务级接口：

```cpp
#include <future>

auto fut = std::async(std::launch::async, [] {
    return 42;
});

int value = fut.get();   // 等待并取结果；异常会在这里重新抛出
```

- `std::launch::async` 强制新线程；`std::launch::deferred` 延迟到 `get()`/`wait()` 时在当前线程执行；不指定策略时由实现决定。
- `std::future` 的析构可能阻塞等待 async 任务完成（取决于实现和策略），不要在持锁时销毁 future。
- `std::promise` / `std::packaged_task` 用于手动设置结果，或把任务包装成可调用对象。
- 标准库没有通用线程池；生产代码常用固定 worker 数加任务队列，或使用第三方库（Intel TBB、folly、Boost.Asio 的线程池）。
- C++20 协程是协作式调度，不是线程替代品；适合 I/O 密集和高并发任务，但需要调度器或框架支持。

**本节要点：**
- 进程隔离、线程共享；共享带来性能，也带来同步问题。
- `fork` 用 COW 复制页表；`exec` 替换程序；`wait` 回收子进程；Windows 用 `CreateProcess`。
- 数据竞争是未定义行为，不只是“结果不对”；用 mutex 或 atomic 修复。
- `volatile` 不是同步；原子操作默认 `seq_cst`，确定瓶颈后再放宽内存序。
- 条件变量用谓词形式；修改谓词状态要持同一把锁；死锁靠固定锁序和 `scoped_lock` 避免。
- `std::jthread` 析构时 request_stop + join；停止是协作式的。
- `thread_local` 是线程私有存储；伪共享按缓存行对齐解决。
