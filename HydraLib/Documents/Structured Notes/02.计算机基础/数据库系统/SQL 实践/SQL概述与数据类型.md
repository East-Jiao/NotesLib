# SQL 是什么

Structured Query Language，**关系型数据库的标准语言**。1974 年 IBM 提出，1986 年成为 ANSI 标准，此后持续演进（SQL-92、SQL:1999、SQL:2016、SQL:2023……）。

各数据库都在标准之上做了**方言扩展**。本套笔记以 **MySQL 8.0（InnoDB）、PostgreSQL、SQLite** 为主线，兼顾 **SQL Server** 与 **Oracle**，凡用法不同处均明确标注。

# SQL 语句分类（必背）

| 分类 | 全称 | 关键字 | 作用 |
|---|---|---|---|
| DDL | Data Definition Language | CREATE / ALTER / DROP / TRUNCATE | 定义库、表、索引等结构 |
| DML | Data Manipulation Language | INSERT / UPDATE / DELETE | 增删改数据 |
| DQL | Data Query Language | SELECT | 查询数据 |
| DCL | Data Control Language | GRANT / REVOKE | 权限控制 |
| TCL | Transaction Control Language | COMMIT / ROLLBACK / SAVEPOINT | 事务控制 |

> 有的教材把 SELECT 归入 DML、把 TRUNCATE 归入 DDL 也说法不一；记住"五类关键字各管什么"即可。

# 五大关系型数据库速览

| | MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|---|
| 定位 | 互联网最常用 | 功能最全的开源库 | 嵌入式 / 单文件 | 微软生态 | 企业级、金融 |
| 默认端口 | 3306 | 5432 | 无（直接操作文件） | 1433 | 1521 |
| 库的概念 | database | database（库内再分 schema） | 一个文件即一个库 | database | 用户即模式 |
| 学习建议 | 主力 | 第二门（标准、严谨） | 本地工具/小程序 | 国企/微软系 | 银行/老系统 |

# 数据类型对照（重点）

## 整数

| 用途 | MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|---|
| 小整数 | TINYINT / SMALLINT | SMALLINT | INTEGER | SMALLINT | NUMBER |
| 常规整数 | INT | INTEGER | INTEGER | INT | NUMBER |
| 大整数 | BIGINT | BIGINT | INTEGER | BIGINT | NUMBER |

- **SQLite 是动态类型**：底层只有 5 个存储类（NULL / INTEGER / REAL / TEXT / BLOB），列声明的 INT 只是"类型亲和性"提示，默认模式下往里塞字符串也能成功（3.37+ 建表时可加 `STRICT` 关键字强制校验）
- Oracle 没有独立整数类型，统一 `NUMBER(p, s)`

## 小数（金额必用精确类型！）

| 类型 | 说明 |
|---|---|
| `DECIMAL(p, s)` / `NUMERIC(p, s)` | 定点数，全库通用（Oracle 写 `NUMBER(p, s)`）。**金额、价格一律用它** |
| FLOAT / DOUBLE / REAL | 浮点数，存在精度误差（`0.1 + 0.2 != 0.3`），只用于科学计算等对精度不敏感的场景 |

## 字符串

| | MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|---|
| 定长 | CHAR(n) | CHAR(n) | — | CHAR(n) | CHAR(n) |
| 变长 | VARCHAR(n)（n = 字符数） | VARCHAR(n) / **TEXT（推荐）** | TEXT | VARCHAR(n)（n = 字节） | VARCHAR2(n)（**默认 n 是字节数**！） |
| 长文本 | TEXT | TEXT | TEXT | VARCHAR(MAX) | CLOB |

- MySQL 的 `CHAR_LENGTH()` 按字符数、`LENGTH()` 按字节数（utf8mb4 下一个汉字占 4 字节），做长度校验时别用错
- PG 的 VARCHAR 不带 n 就等于 TEXT，两者无性能差别，PG 惯用 TEXT
- Oracle 的 `VARCHAR2(10)` 默认最多存 10 **字节**，中文环境下应写 `VARCHAR2(10 CHAR)` 按字符算

## 日期时间（方言差异最大的一类）

| | MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|---|
| 日期 | DATE | DATE | TEXT / INTEGER / REAL | DATE | **DATE（含时分秒！）** |
| 日期+时间 | DATETIME | TIMESTAMP | 同上（约定格式） | DATETIME2 | TIMESTAMP |
| 带时区 | TIMESTAMP | **TIMESTAMPTZ（推荐）** | 存 UTC 字符串 | DATETIMEOFFSET | TIMESTAMP WITH TIME ZONE |

- **SQLite 没有原生日期类型**：约定用 TEXT（ISO8601 字符串 `'2026-09-06 12:00:00'`）、INTEGER（Unix 秒）或 REAL（Julian 天数）存，配合 `date()` / `datetime()` / `strftime()` 函数处理
- MySQL 的 DATETIME vs TIMESTAMP 是高频面试题：DATETIME 无时区概念、范围 1000~9999 年、8 字节；TIMESTAMP 底层存 UTC、随会话时区自动转换、只到 2038 年（4 字节）
- Oracle 的 DATE 本身就带时间（精确到秒），与 MySQL 的 DATE 不同，单独记

## 布尔

| MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|
| 无，TINYINT(1)（0/1） | **BOOLEAN**（true/false） | 无，INTEGER 0/1 | BIT（0/1） | NUMBER(1) |

MySQL 里 `WHERE is_ok = TRUE` 能跑，只是因为 TRUE 被解释为 1，本质没有布尔类型。

## JSON

| MySQL | PostgreSQL | SQLite | SQL Server | Oracle |
|---|---|---|---|---|
| JSON（8.0+） | JSON / **JSONB**（二进制存储、可建索引，推荐） | TEXT + json 函数（3.38+ 内置） | NVARCHAR + JSON 函数（2016+） | CLOB + 函数 |

# 引号规则（最容易踩的方言坑）

| 数据库 | 标识符引用（表名/列名） | 字符串字面量 |
|---|---|---|
| MySQL | 反引号 `` `name` `` | 单引号 `'abc'` |
| PostgreSQL / Oracle / 标准 SQL | 双引号 `"name"` | 单引号 `'abc'` |
| SQLite | 双引号、方括号、反引号都兼容 | 单引号 `'abc'` |
| SQL Server | 方括号 `[name]`（惯用） | 单引号 `'abc'` |

- 标准规则：**双引号是标识符，单引号才是字符串**。MySQL 默认模式下双引号也能当字符串用（宽松），开启 `ANSI_QUOTES` 模式后就按标准来
- 不加引号时，各库对标识符大小写的处理不同：MySQL 保留原样；PG **折叠为小写**；Oracle **折叠为大写**；SQLite 不区分

## 大小写敏感性

| 对象 | 规则 |
|---|---|
| 关键字、函数名 | 全部不敏感（`SELECT` = `select`） |
| MySQL 表名 | **Linux 上敏感**、Windows 上不敏感（由 `lower_case_table_names` 控制）；列名一律不敏感 |
| MySQL 数据值 | 默认排序规则以 `_ci` 结尾（不区分大小写），`'abc' = 'ABC'` 为真 |
| PG | 标识符折叠为小写后**区分**大小写 |
| LIKE 查询 | MySQL 默认不区分大小写；**PG 的 LIKE 区分**，`ILIKE` 才不区分；SQLite 对 ASCII 字母不区分 |

# 注释与其他小差异

```sql
-- 单行注释（全库通用）
#  MySQL 独有的单行注释
/* 多行
   注释 */
```

- 语句以分号 `;` 结束
- Oracle 里 SELECT 必须指明来源表，没表也要写 `FROM dual`；MySQL / PG / SQLite / SQL Server 可以直接 `SELECT 1 + 1;`
- 自连接、子查询、索引、事务等主题在后续笔记中展开：见[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/单表查询|单表查询]]、[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/索引与执行计划|索引与执行计划]]、[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/事务与锁|事务与锁]]

# 注意事项

- ❌ 用双引号包字符串（`"abc"`）：在 PG/Oracle 里它是标识符，会直接报"列不存在"
- ❌ 建库用 utf8 字符集（MySQL 的 utf8 实为 utf8mb3，存不了 emoji），用 **utf8mb4**
- ❌ 用 FLOAT/DOUBLE 存金额，用 DECIMAL
- ❌ 想当然认为 VARCHAR(n) 各库都按字符算（SQL Server 按字节、Oracle 默认按字节）
- ❌ MySQL 的 TIMESTAMP 和 DATETIME 混用不区分（一个有时区一个没有，范围也不同）
- ✅ 跨库迁移的 SQL 尽量只用标准语法：单引号字符串、CURRENT_TIMESTAMP、CAST、CASE WHEN
- ✅ 记不住函数名时优先翻[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/常用函数|常用函数]]的对照表，别凭感觉猜
