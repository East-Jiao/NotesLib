Unity 脚本使用 C#，但和纯 C# 项目有几个关键区别：类继承 `MonoBehaviour`、由引擎调用生命周期方法、字段可序列化显示在 Inspector。

## 脚本基本结构
```csharp
using UnityEngine;   // 引擎核心命名空间（必加）
using System.Collections;  // 协程 IEnumerator（用到才加）

public class Player : MonoBehaviour   // 类名 = 文件名
{
    // 1. 字段（序列化，Inspector 可见）
    public float speed = 5f;

    // 2. 生命周期方法（引擎自动调用）
    void Awake() { }          // 对象创建时
    void Start() { }          // 第一帧前
    void Update() { }         // 每帧

    // 3. 自己的方法
    public void Jump() { }
}
```

### 关键规则
- 类名必须与文件名一致，且只能有一个 MonoBehaviour 类
- 继承 `MonoBehaviour` 才能挂到 GameObject 上；纯逻辑类可继承普通类不挂载
- 生命周期方法用 `void` 而非 `public void`（Unity 按方法名反射调用，修饰符无所谓但约定不写）
- 方法名大小写敏感：`Update` 每帧调用，写 `update` 就只是个普通方法

## 生命周期方法速查
| 方法 | 调用时机 | 用途 |
| :--: | :--: | :--: |
| `Awake` | 对象创建时，最先 | 初始化自身引用、字段 |
| `OnEnable` | 对象/组件每次启用时 | 订阅事件 |
| `Start` | 第一帧 Update 之前 | 跨对象初始化 |
| `FixedUpdate` | 固定时间步（默认 0.02s） | 物理相关操作 |
| `Update` | 每帧一次 | 输入、逻辑、移动 |
| `LateUpdate` | Update 之后 | 相机跟随 |
| `OnDisable` | 对象/组件失活时 | 取消订阅 |
| `OnDestroy` | 销毁前 | 清理 |

## 常用 C# 语法要点
```csharp
public class SyntaxDemo : MonoBehaviour
{
    // 属性：推荐用属性封装字段，序列化用字段
    private int _hp;
    public int Hp
    {
        get => _hp;
        private set => _hp = Mathf.Max(0, value);   // 表达式体写法
    }

    void Demo()
    {
        // 三目/空合并
        SpriteRenderer sr = GetComponent<SpriteRenderer>() ?? null;
        float x = sr != null ? sr.color.a : 0f;

        // foreach / 数组
        foreach (Transform child in transform)
        {
            child.gameObject.SetActive(false);
        }

        // Lambda / 委托（按钮事件常用）
        // GetComponent<Button>().onClick.AddListener(() => Debug.Log("点击"));
    }
}
```

### 命名规范
- 类名、方法名：**PascalCase**（`PlayerController`）
- 局部变量、私有字段：**camelCase**（`playerSpeed`，私有字段可加 `_` 前缀）
- public 字段：PascalCase（`public float speed` 在 Inspector 显示为 "Speed"）
- 常量：全大写（`public const int MAX_HP = 100`）

## 脚本编译流程
- 所有脚本统一编译成程序集，编译错误时整个工程无法进入 Play 模式
- Console 窗口报错：双击错误行可直接跳到出错的脚本位置
- 热重载：修改脚本保存后 Unity 自动重新编译，运行中的游戏会中断并重载
- 引用其他脚本类时不需要 using 自己的命名空间（默认全局命名空间）；只有自己定义了 namespace 才需要 using

### 常见编译错误
| 错误信息 | 原因 |
| :--: | :--: |
| `CS0246 找不到类型或命名空间` | 缺 using / 类名拼错 / 类没编译 |
| `CS1002 ; expected` | 漏分号/大括号不匹配 |
| `NullReferenceException` | 运行时引用未赋值，先检查 Inspector 拖拽是否漏了 |
| `MissingReferenceException` | 引用的对象已被 Destroy，还在使用 |

## 注意点总结
- **Update 里不要 `new` 大量对象**（GC 卡顿），需要重复生成的用对象池
- 浮点数比较用 `Mathf.Approximately`，不要直接使用==
- 字符串拼接大量使用用 `StringBuilder` 或 `$"..."` 插值
- `Time.deltaTime` 只在 Update 系使用；FixedUpdate 里物理移动不需要乘它
- 所有 C# 基础语法（类、继承、接口、委托、泛型、List/字典）都适用，建议复习；游戏逻辑复杂度取决于你的 C# 功底
- 脚本报错编译不通过时，先看 Console 第一行错误，往往后面几十行是连带报错
