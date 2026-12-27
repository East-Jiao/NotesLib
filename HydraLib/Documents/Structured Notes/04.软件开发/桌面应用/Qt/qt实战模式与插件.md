# Qt 实战模式：设置持久化、翻译与插件

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt事件循环与多线程]]

## QSettings：设置持久化

```cpp
QSettings s("Hydranemo", "EditorTool");
s.setValue("recent/project", "D:/proj.uproj");
QString p = s.value("recent/project").toString();
```
- Windows 存注册表、macOS/Linux 存 plist/ini——平台差异被封装
- 分组 `s.beginGroup("editor")` / `endGroup()`；数组 `beginWriteArray` 存最近文件列表
- 设置变更即时落盘（sync() 手动强制）；大数据别塞 QSettings（用 JSON/SQLite 文件）

## 国际化 i18n

- 源码包裹 `tr("Open Project")`；lupdate 扫描生成 .ts → Qt Linguist 翻译 → lrelease 编译 .qm
- 运行时切换：`QTranslator::load` + 重译事件（`QEvent::LanguageChange` 广播）
- 工具出海（发行商内部工具多语言）就是这套流程

## 插件系统（QPluginLoader）

编辑器扩展（导入器/工具面板）的经典架构：

```cpp
// 插件接口（纯虚 + Q_DECLARE_INTERFACE）
class ImporterPlugin {
public:
    virtual ~ImporterPlugin() = default;
    virtual QStringList supportedExts() const = 0;
    virtual bool import(const QString &path) = 0;
};
Q_DECLARE_INTERFACE(ImporterPlugin, "com.hydranemo.ImporterPlugin/1.0")
```

- 插件 DLL 里 `Q_PLUGIN_METADATA(IID)` + 实现 `Q_INTERFACES`
- 宿主 `QPluginLoader(loader.path)` → `instance()` → qobject_cast 到接口
- 与引擎热更 DLL 的差异：Qt 插件走**元对象协议**（版本校验、接口查询），C++ ABI 兼容要求两端同编译器——Qt6 插件必须同大版本重编译

## Model/View 进阶（大数据表格）

引擎资产浏览器上万行：继承 QAbstractTableModel，重写 rowCount/columnCount/data——**数据按需取**（视图只请求可见行），配合 fetchMore 懒加载。排序用 QSortFilterProxyModel 不动源数据。这是「便利类 QTableWidget 撑不住」之后的正规军。

## 相关

[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt工程化与cmake集成|Qt工程化与CMake集成]] [[HydraLib/Documents/Structured Notes/06.游戏开发/游戏引擎架构/反射与序列化系统|反射与序列化系统]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
