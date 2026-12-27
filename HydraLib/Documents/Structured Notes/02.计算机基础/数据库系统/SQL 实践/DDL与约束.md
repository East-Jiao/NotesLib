# 建库

```sql
-- MySQL：database ≈ schema，建库时指定字符集（推荐 utf8mb4）
CREATE DATABASE shop DEFAULT CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

-- PostgreSQL：库是独立连接单元，库内再建 schema 分组
CREATE DATABASE shop;
CREATE SCHEMA shop;

-- SQLite：没有建库语句，连接一个文件即创建库
-- sqlite3 shop.db
```

# 建表模板

```sql
-- MySQL 示例（其他库差异见下文）
CREATE TABLE student (
    id          BIGINT        PRIMARY KEY AUTO_INCREMENT,          -- 自增主键
    name        VARCHAR(50)   NOT NULL COMMENT '姓名',             -- MySQL 列注释
    class_id    INT           NOT NULL,
    score       DECIMAL(5,1)  NOT NULL DEFAULT 0,
    gender      TINYINT(1)    NOT NULL DEFAULT 1,
    email       VARCHAR(100)  UNIQUE,
    created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_class FOREIGN KEY (class_id)
        REFERENCES class (id) ON DELETE CASCADE
);
```

# 五大约束

| 约束 | 关键字 | 说明与方言差异 |
|---|---|---|
| 非空 | `NOT NULL` | 必填 |
| 默认值 | `DEFAULT` | MySQL 8.0+ 才允许表达式/函数作默认值；PG 一直支持任意表达式 |
| 唯一 | `UNIQUE` | ⚠️ MySQL / PG / SQLite / Oracle 允许多行 NULL；**SQL Server 只允许一行 NULL** |
| 主键 | `PRIMARY KEY` | = NOT NULL + UNIQUE，一表一个（复合主键算一个） |
| 外键 | `FOREIGN KEY` | 见下 |
| 检查 | `CHECK` | ⚠️ **MySQL 8.0.16 之前语法能写但直接被忽略**；8.0.16+ 才真正生效 |

```sql
CHECK (age BETWEEN 0 AND 150),
CHECK (score >= 0 AND score <= 100)
```

## 外键的 ON DELETE / ON UPDATE 行为

| 行为 | 效果 |
|---|---|
| `CASCADE` | 主表删除 → 从表关联行一起删 |
| `SET NULL` | 主表删除 → 从表外键列置 NULL（该列必须允许 NULL） |
| `RESTRICT` / `NO ACTION` | 有关联数据就拒绝删除（默认） |

- MySQL 的 InnoDB 支持外键，**MyISAM 引擎不支持**（写了也不生效）
- **SQLite 默认关闭外键检查**，每个连接要先执行 `PRAGMA foreign_keys = ON;`
- 互联网公司实践中常**不用物理外键**（影响导入导出、分库分表、热点行锁），由应用层保证一致性；但课设、传统系统、面试手写都要求会

## 自增主键的方言（必背）

| 数据库 | 写法 |
|---|---|
| MySQL | `AUTO_INCREMENT`（写在列定义上） |
| PostgreSQL | `GENERATED ALWAYS AS IDENTITY`（标准写法，推荐）或老写法 `SERIAL` |
| SQLite | `INTEGER PRIMARY KEY` 即成为 rowid 别名、自动自增（`AUTOINCREMENT` 关键字很少需要） |
| SQL Server | `IDENTITY(1,1)`（起始值 1，步长 1） |
| Oracle | `GENERATED ALWAYS AS IDENTITY`（12c+；更老靠 SEQUENCE 序列） |

> SQLite 的自增列类型**必须精确写 INTEGER**：`INTEGER PRIMARY KEY` 才是 rowid 别名，写成 `INT PRIMARY KEY` 就不是。

### MySQL 自增的两个细节

- 8.0 起自增计数器持久化（重启不复位）；8.0 之前重启会重置为 max(id)+1，删除尾部数据后重启可能复用 id
- 计数器只增不减：DELETE 全表后再插入 id 不从 1 开始；**TRUNCATE 会重置**

# ALTER TABLE（方言差异重灾区）

```sql
-- 加列（全库通用；SQL Server 写 ADD 不带 COLUMN）
ALTER TABLE student ADD COLUMN phone VARCHAR(20);

-- 改列类型
ALTER TABLE student MODIFY       age BIGINT;            -- MySQL / Oracle：MODIFY
ALTER TABLE student ALTER COLUMN age TYPE BIGINT;      -- PostgreSQL：要加 TYPE
ALTER TABLE student ALTER COLUMN age BIGINT;           -- SQL Server：无 TYPE

-- 改列名
ALTER TABLE student RENAME COLUMN age TO nianling;     -- MySQL 8.0+ / PG / Oracle / SQLite 3.25+
-- MySQL 5.7 用：ALTER TABLE student CHANGE age nianling BIGINT;
EXEC sp_rename 'student.age', 'nianling', 'COLUMN';    -- SQL Server

-- 删列
ALTER TABLE student DROP COLUMN phone;

-- 加 / 删约束
ALTER TABLE student ADD CONSTRAINT uq_email UNIQUE (email);
ALTER TABLE student DROP CONSTRAINT uq_email;          -- PG / SQL Server / Oracle
ALTER TABLE student DROP INDEX uq_email;               -- MySQL：唯一约束本质是索引
```

- **SQLite 的 ALTER 极其有限**：只有 RENAME TABLE、RENAME COLUMN（3.25+）、ADD COLUMN、DROP COLUMN（3.35+）。**不能改列类型、不能改约束**——要改只能新建表 → 复制数据 → 改名
- MySQL 8.0 的加列默认 INSTANT 算法（秒级、不重建表）；改列类型仍会重建表
- PG 的 ADD COLUMN 带默认值自 11 起也不重写整表

# DROP 对象

```sql
DROP TABLE IF EXISTS student;   -- IF EXISTS 全库支持，防报错
DROP DATABASE shop;
DROP VIEW v1;
DROP INDEX idx_score ON student;   -- MySQL（索引挂在表下）
DROP INDEX idx_score;              -- PG / SQLite（索引是独立对象）
DROP INDEX student.idx_score;      -- SQL Server（模式.索引）
```

> 生产环境删表/删库前：确认备份、确认连的库（`SELECT DATABASE();` / 库名）、可先把表改名 `_to_drop` 观察一段时间再真删。

# 注意事项

- ❌ 用 FLOAT/DOUBLE 存金额（浮点误差），用 DECIMAL
- ❌ MySQL 建库用 utf8（实为 utf8mb3，存不了 emoji），用 **utf8mb4**
- ❌ 以为 CHECK 约束在 MySQL 5.7 生效（被静默忽略）
- ❌ SQLite 忘开 `PRAGMA foreign_keys = ON` 就以为外键在工作（默认不查）
- ❌ SQL Server 的 UNIQUE 列想插两个 NULL（只允许一个）
- ❌ 表/列名用保留字（`order`、`user`、`desc`…），之后每次都要加引号引用
- ✅ 主键用自增 BIGINT 或雪花 id，别用随机 UUID（对聚簇索引不友好，见[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/索引与执行计划|索引与执行计划]]）
- ✅ 表结构变更先在测试库演练，评估表大小与锁的影响再上线
