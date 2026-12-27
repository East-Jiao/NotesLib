# Debug与调试

调试占游戏开发的时间比例很高。掌握日志、断点、可视化辅助，能大幅缩短"找 bug"的时间。

## 日志输出（Debug 类）

```csharp
Debug.Log("普通信息");                    // 白色
Debug.LogWarning("警告：资源未加载");      // 黄色，不影响运行
Debug.LogError("错误：引用为空");          // 红色，标记问题
Debug.LogFormat("玩家 {0} 得分 {1}", name, score);  // 格式化

// 带上下文（点击日志自动选中对应对象，超好用）
Debug.Log("玩家被攻击", gameObject);
Debug.LogError("HP 为负", this);

// 条件日志：只在开发版输出（打包后自动剔除）
Debug.unityLogger.logEnabled = Debug.isDebugBuild;
```

Console 窗口使用技巧：
- 按错误类型过滤（Error/Warning/Log）
- **Collapse** 折叠重复日志；右键错误可查看堆栈（Stack Trace）
- 双击日志跳到出错的代码行
- 日志过多会拖慢性能，正式版减少 Log 数量

## 断言与检查

```csharp
Debug.Assert(rb != null, "缺少 Rigidbody2D");
// 断言失败 → 红色错误（编辑器下暂停播放），快速定位配置遗漏
```

## 断点调试（Visual Studio / VS Code）

1. 在代码行号左侧点击设置断点（红点）
2. 编辑器进入 **Play 模式**，代码执行到断点时**编辑器会暂停**
3. 在 IDE 中查看/修改变量值，`F5` 继续、`F10` 单步执行

注意：断点调试只在编辑器内有效（需勾选 `Project Settings > Editor > Enter Play Mode Settings` 相关选项的常规情况）；打包版断点需 Development Build + Script Debugging。

## Gizmos（场景视图可视化）

在 Scene 视图画出调试图形，**不进入游戏画面**：

```csharp
public class GizmoDemo : MonoBehaviour
{
    public float attackRange = 2f;

    // 编辑器中每帧调用（仅在 Scene 视图显示）
    void OnDrawGizmosSelected()
    {
        Gizmos.color = Color.red;
        Gizmos.DrawWireSphere(transform.position, attackRange);  // 攻击范围
        Gizmos.DrawLine(transform.position, transform.position + Vector3.up); // 射线
        // 也支持 DrawCube / DrawRay / DrawIcon
    }

    // 未选中时也显示
    void OnDrawGizmos()
    {
        Gizmos.DrawIcon(transform.position, "enemy.png");
    }
}
```

- `OnDrawGizmos` / `OnDrawGizmosSelected` 只在编辑器中调用（运行时不调用）
- 把"视觉化范围"画出来，调参数时所见即所得
- `Debug.DrawLine(a, b, Color.red)` 可在**运行时**的 Scene 视图画线

## 条件编译（打包优化）

```csharp
#if UNITY_EDITOR
    Debug.Log("只在编辑器运行");
#endif

#if DEVELOPMENT_BUILD
    Debug.Log("只在开发构建运行");
#endif

#if UNITY_ANDROID
    // Android 专属代码
#elif UNITY_IOS
    // iOS 专属代码
#endif
```

## Profiler（性能分析器）

- 打开：`Window > Analysis > Profiler`，**运行时查看**每帧的 CPU/GPU/内存开销
- 常用面板：CPU Usage（脚本耗时）、Memory（内存分配）、Rendering（渲染批次）
- 查找卡顿：进入 Profiler，注意 Scripts 中的耗时大户和 **GC Alloc**（每帧分配内存 = 卡顿元凶）

```csharp
// 手动标记代码段（在 Profiler 中查看耗时）
UnityEngine.Profiling.Profiler.BeginSample("MyLogic");
// ... 代码 ...
UnityEngine.Profiling.Profiler.EndSample();
```

## 常见 Bug 类型与排查思路

| Bug 现象 | 排查方向 |
| :--: | :--: |
| 空引用异常（NullReference） | Inspector 拖拽漏了？对象被 Destroy？场景切换后引用失效？ |
| 对象没动/没反应 | 脚本是否挂上、是否失活、生命周期函数名是否拼错（Update→update） |
| 数值异常变大 | 忘了乘 Time.deltaTime / 多脚本同时控制同一字段 |
| 碰撞不触发 | 缺 2D 后缀？缺刚体？Is Trigger 勾没勾？Layer 矩阵允许？ |
| 动画不动 | Animator 控制器/参数名/过渡条件 |
| 只有打包后出问题 | 平台差异：路径（dataPath 只读）、PlayerPrefs、大小写、压缩 |

## 注意点总结

- `Debug.Log` 里的字符串拼接每帧执行会产生 GC 分配，循环里慎用
- 排查异常优先看 **Console 第一行**报错 + 堆栈最上层调用（自己代码的位置）
- `Try` 全场景一次性开启：勾选 Console 右上角 `Pause on Error`，报错时自动暂停定位
- 编辑器运行慢：关闭不用的窗口、减少每帧 Debug.Log、检查死循环协程
- 打包版出问题：勾选 `Development Build` + `Script Debugging` 再打包，能连 IDE 调试
- 养成习惯：**改动后立即 Play 测试**，一次改多处再调试很难定位问题
