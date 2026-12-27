# 场景（Scene）
场景是游戏世界的容器，存放该关卡的所有游戏对象（角色、地形、灯光、UI、相机）。一个游戏通常由多个场景组成：主菜单场景、游戏场景、结算场景

### 场景相关操作
- 新建场景：`File > New Scene`
- 保存场景：`Ctrl+S`，场景文件后缀 `.unity`，放在 `Assets/Scenes` 下
- 打开场景：Project 窗口双击 `.unity` 文件

### 场景管理（代码）
```csharp
using UnityEngine;
using UnityEngine.SceneManagement;

public class SceneLoader : MonoBehaviour
{
    // 需要先在 Build Settings 中把场景加入构建列表
    public void LoadGameScene()
    {
        SceneManager.LoadScene("Game");           // 按场景名加载
    }

    public void LoadSceneByIndex()
    {
        SceneManager.LoadScene(1);                // 按 Build Settings 中的索引加载
    }

    public void ReloadCurrent()
    {
        Scene current = SceneManager.GetActiveScene();
        SceneManager.LoadScene(current.name);     // 重载当前场景 = 重新开始
    }
}
```

**单场景加载**会销毁旧场景所有对象；想要保留对象跨场景，用 `DontDestroyOnLoad`：

```csharp
void Awake()
{
    DontDestroyOnLoad(gameObject);   // 该对象在切换场景时保留（如全局管理器、BGM）
}
```

## GameObject（游戏对象）
游戏中的每个物体都是 GameObject，它本身**只是个空壳**，行为全部由挂载的组件（Component）决定

### 创建方式
| 方式 | 说明 |
| :--: | :--: |
| 菜单创建 | `GameObject > 2D Object > Sprite` 等 |
| `Ctrl+Shift+N` | 创建空对象 |
| 拖入预制体 | 从 Project 拖到 Hierarchy |
| 代码创建 | `new GameObject()` 或 `Instantiate(prefab)` |

### 层级关系（父子关系）
- 子对象会**跟随**父对象移动/旋转/缩放（相对坐标）
- 拖动对象到另一个对象下即可建立父子关系
- 用途：玩家对象下挂武器、血条 UI、碰撞点；敌人对象下挂多个身体部位

### 对象激活状态
- **Active/Inactive**：勾选 Inspector 左上角复选框，或代码 `SetActive(true/false)`
- 失活对象：不执行脚本、不渲染、不参与物理，但仍存在于场景中
- 常用技巧：用失活代替删除（如对象池中的子弹），避免频繁创建销毁的开销
```csharp
gameObject.SetActive(false);      // 失活自己
transform.parent.gameObject.SetActive(true);  // 激活父对象
```

### 常用成员与查找
```csharp
public class GameObjectDemo : MonoBehaviour
{
    void Demo()
    {
        // 自身引用
        gameObject;                    // 当前组件所在的 GameObject
        transform;                     // 自身的 Transform 组件（最常用，无需 GetComponent）

        // 查找对象
        GameObject.Find("Player");     // 按名字查找（慢，不推荐循环使用）
        GameObject.FindWithTag("Enemy"); // 按标签查找
        transform.Find("Gun");         // 在子对象中查找（相对查找，较快）

        // 获取组件
        Rigidbody2D rb = GetComponent<Rigidbody2D>();
        SpriteRenderer sr = GetComponentInChildren<SpriteRenderer>(); // 含子对象
    }
}
```

### 销毁对象
```csharp
Destroy(gameObject);            // 销毁自身（下一帧真正移除）
Destroy(gameObject, 2f);        // 2 秒后销毁
Destroy(other);                 // 销毁其他对象
DestroyImmediate(obj);          // 立即销毁，仅限编辑器脚本使用
```

## 注意点总结
- `Find()` 按名字查找性能差，频繁调用会造成卡顿，尽量用引用赋值（Inspector 拖拽）或缓存
- 场景切换时所有对象默认被销毁，需要保留的对象记得 `DontDestroyOnLoad`
- 父子关系中，改子对象的 Transform 时注意区分世界坐标和本地坐标（见 Transform 笔记）
- 失活对象上的脚本 `Awake` 不会被调用，直到重新激活才调用；`Start` 同理
- 删除对象要在自己脚本里用 `Destroy(gameObject)`，不要直接 `new` 管理生命周期
- `LoadScene` 按索引加载时，索引顺序以 `Build Settings` 里的排列为准，漏加场景会报错
