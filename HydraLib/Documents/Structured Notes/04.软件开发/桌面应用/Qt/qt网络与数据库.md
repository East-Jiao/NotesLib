# Qt 网络与数据库

> 难度：★3 · 前置：[[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt事件循环与多线程|Qt事件循环与多线程]]

## Qt 网络访问（QNetworkAccessManager）

```cpp
auto *nam = new QNetworkAccessManager(this);   // 一实例复用（内部连接池）
QNetworkRequest req(QUrl("https://api.example.com/asset"));
req.setRawHeader("Authorization", "Bearer ***");
auto *reply = nam->get(req);
connect(reply, &QNetworkReply::finished, this, [this, reply] {
    reply->deleteLater();
    if (reply->error() == QNetworkReply::NoError)
        parse(reply->readAll());
    else
        qWarning() << reply->errorString();
});
```

要点：
- **全异步**：finished 信号回 GUI 线程——不用自己开线程做 HTTP
- 上传：`post(QHttpMultiPart)`（表单/文件）；下载进度 `downloadProgress(qint64,qint64)`
- SSL 证书错误按需 `ignoreSslErrors`（内网自签场景）
- 工具场景：拉版本清单、上传日志/截图、请求构建服务器

## 本地数据库（Qt SQL + SQLite）

```cpp
QSqlDatabase db = QSqlDatabase::addDatabase("QSQLITE");
db.setDatabaseName("editor_cache.db");
db.open();
QSqlQuery q;
q.prepare("INSERT INTO assets(guid, path, size) VALUES(?, ?, ?)");
q.addBindValue(guid); q.addBindValue(path); q.addBindValue(size);
q.execBatch();
```

- 驱动插件：QSQLITE 内置支持；MySQL/PSQL 需要对应驱动 DLL
- ** QSqlQuery 必须 prepare + bind**（防注入 + 语句缓存）；遍历 `while (q.next()) q.value(0)`
- 工具场景：资产索引缓存、构建历史、Crash 记录——比 QSettings 大一个量级的数据
- 模型直连：QSqlTableModel 绑到 QTableView 即得可编辑表格

## 与引擎工具的典型组合

设置( QSettings) + 缓存(SQLite) + 远端(HTTP) 三件套构成内部工具的数据层；鉴权走 QNetworkReply 的 401 重试流程（token 刷新再发）。

## 相关

[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/SQL概述与数据类型|SQL 是什么]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/qt实战模式与插件|Qt实战模式与插件]] [[HydraLib/Documents/Structured Notes/04.软件开发/桌面应用/Qt/学习导航|Qt目录]]
