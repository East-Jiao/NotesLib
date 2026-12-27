# 预制体Prefab

预制体（Prefab）是把场景中的对象**存成资源**，用于重复创建同一类对象：敌人、子弹、金币、UI 弹窗。修改预制体 = 修改所有实例。

## 核心概念

- 场景中的对象 → 拖到 Project 窗口 → 生成 `.prefab` 资源
- 拖入后，场景里的原对象变成预制体的**实例**（Hierarchy 中名字变蓝色）
- 预制体资源修改 → 所有实例同步更新（一处修改，处处生效）
- 预制体可嵌套：预制体里包含子预制体（如"敌人"包含"武器"预制体）

## 创建与使用

```
方式一（拖拽）：
1. 场景中摆好对象（组件、子对象、Inspector 参数全配好）
2. 从 Hierarchy 拖到 Project 窗口的 Prefabs 文件夹

方式二（菜单）：
Project 窗口右键 > Create > Prefab（先建空预制体，再编辑）
```

### 代码实例化（运行时生成）

```csharp
public class Spawner : MonoBehaviour
{
    public GameObject enemyPrefab;      // Inspector 拖入预制体
    public Transform spawnPoint;

    void Update()
    {
        if (Input.GetKeyDown(KeyCode.Space))
        {
            // Instantiate(预制体, 位置, 旋转)
            GameObject e = Instantiate(enemyPrefab, spawnPoint.position, Quaternion.identity);

            // 生成后调整/取组件
            Enemy enemy = e.GetComponent<Enemy>();
            enemy.Init(level: 3);
        }
    }

    // 获取预制体引用
    GameObject prefab = enemyPrefab;   // 资源引用（只读，不要改它的 Transform）
}
```

## 实例 vs 资源的覆盖（Override）

- 修改**实例**的某个属性 → 该属性在 Inspector 中**加粗**（蓝色粗体），表示"覆盖"了预制体默认值
- 实例的覆盖只影响自己，不影响资源和其它实例
- 覆盖可撤销：Inspector 属性右键 > `Revert`（还原为预制体值）

### 同步修改（三种途径）

| 操作 | 说明 |
| :--: | :--: |
| 双击预制体资源 | 进入 **Prefab Mode**（独立编辑预制体），修改影响所有实例 |
| 实例属性右键 > Apply | 把当前实例的覆盖**应用到预制体**（影响所有实例） |
| 拖回 Project | 覆盖原资源或另存为新预制体 |

## 预制体变体（Prefab Variant）

- 基于已有预制体创建"子类"：`右键预制体 > Create > Prefab Variant`
- 变体继承父预制体的所有内容，可覆盖部分属性/添加组件
- 典型用途：同基础（敌人）不同皮肤（红/蓝敌人）、金币大小变体
- 修改父预制体 → 变体同步（除非变体覆盖了该属性）

## 运行时修改的注意点

- `Instantiate` 出来的实例：改 Transform/组件/参数都行，但**改完不会写回预制体资源**
- 需要批量改预制体 → 在 Prefab Mode 里改资源，或实例上 Apply
- 场景中直接拖入的实例在 Play 模式下修改，退出 Play 会回滚（不保存）

```csharp
// 运行时给所有敌人加血量上限（正确做法：改预制体资源，编辑器操作）
// 代码里通常这样：
public class Enemy : MonoBehaviour
{
    public int maxHp = 10;   // 在预制体 Inspector 里统一配，实例可覆盖
}
```

## 注意点总结

- **预制体引用类型必须是 GameObject**：`public GameObject enemyPrefab`，不是 `public Enemy`（虽然 Enemy 也能拖，但类型不通用）
- 场景里修改实例后忘记 Apply，改动不会同步给其它实例（最常踩的坑）
- 实例对象被 `Destroy` 只影响该实例，预制体资源不受影响（下次 Instantiate 还是原样）
- 嵌套预制体修改内层：先点开子预制体进入 Prefab Mode，改完注意保存
- 变体不要套娃过深（变体的变体），维护成本爆炸，超过两层就考虑拆开
- 预制体丢失引用：删除预制体资源后实例显示红色错误，重新赋值或 Revert
- `PrefabUtility`（编辑器脚本）可在代码里批量操作预制体，游戏运行时不可用
