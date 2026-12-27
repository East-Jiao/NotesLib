# INSERT

```sql
-- 单行插入（推荐显式列出列名，表结构变更时不易出错）
INSERT INTO student (id, name, age) VALUES (1, '张三', 18);

-- 多行插入
INSERT INTO student (name, age) VALUES ('李四', 19), ('王五', 20);

-- 从其他表导入（SELECT 的列与前面列一一对应）
INSERT INTO student_bak (name, age)
SELECT name, age FROM student WHERE age >= 18;
```

- 未指定的列取 DEFAULT（没有默认值则为 NULL）
- 主键/唯一键冲突会直接报错；想"冲突了自动处理"见下方 UPSERT

### 插入后取自增主键（方言差异）

| 数据库 | 写法 |
|---|---|
| MySQL | `SELECT LAST_INSERT_ID();`（同一连接内有效） |
| PostgreSQL | `INSERT … RETURNING id;`（最优雅；UPDATE/DELETE 也支持 RETURNING） |
| SQLite | `SELECT last_insert_rowid();`（3.35+ 也支持 RETURNING） |
| SQL Server | `SELECT SCOPE_IDENTITY();` 或 `OUTPUT INSERTED.id` |
| Oracle | PL/SQL 里 `RETURNING id INTO 变量` |

# UPDATE

```sql
UPDATE student
SET age = age + 1, updated_at = NOW()
WHERE id = 1;
```

- **不带 WHERE 会更新全表**！可开启安全模式防手滑：MySQL `SET sql_safe_updates = 1;`（之后不带 WHERE/KEY 的更新会被拒绝）
- 养成习惯：UPDATE 前先用同样的 WHERE 跑一遍 SELECT 确认影响范围

### 跨表更新（方言差异大）

```sql
-- MySQL：UPDATE 多表
UPDATE student s JOIN class c ON s.class_id = c.id
SET s.grade_name = c.grade_name;

-- PostgreSQL / SQL Server：UPDATE … FROM
UPDATE student s
SET grade_name = c.grade_name
FROM class c WHERE s.class_id = c.id;

-- Oracle / 通用写法：相关子查询
UPDATE student s
SET grade_name = (SELECT c.grade_name FROM class c WHERE c.id = s.class_id);
```

> MySQL 里 UPDATE 的子查询不能直接引用被更新的目标表（报错 1093），把子查询再包一层派生表即可：`SET x = (SELECT t.x FROM (SELECT …) t)`。

# DELETE 与 TRUNCATE

```sql
DELETE FROM student WHERE id = 1;   -- 逐行删、记日志、可回滚、触发 DELETE 触发器
DELETE FROM student;                -- 全表删（WHERE 忘写就是灾难）
TRUNCATE TABLE student;             -- 快速清空整表
DROP TABLE student;                 -- 连表结构一起删
```

### DELETE vs TRUNCATE vs DROP

| | DELETE | TRUNCATE | DROP |
|---|---|---|---|
| 语句类型 | DML | DDL | DDL |
| 可加 WHERE | ✅ | ❌ | — |
| 速度 | 慢（逐行记日志） | 快 | 快 |
| 自增计数器 | 保留 | **重置回初始值** | — |
| 触发触发器 | ✅ | ❌ | ❌ |
| 可回滚 | ✅ | **视库而定** ⬇ | MySQL 不可 / PG 可 |

> TRUNCATE 的可回滚性是重要方言差异：**MySQL 里 TRUNCATE 隐式提交、不可回滚；PostgreSQL 里 TRUNCATE 是事务性语句、可以 ROLLBACK**。SQLite 没有 TRUNCATE，用不带 WHERE 的 DELETE 代替。

# UPSERT：存在则更新，不存在则插入（方言差异最大）

```sql
-- MySQL：冲突键 = 主键或任一唯一索引
INSERT INTO stock (sku, qty) VALUES ('A001', 100)
ON DUPLICATE KEY UPDATE qty = qty + 100;

-- PostgreSQL / SQLite 3.24+：标准风格，推荐
INSERT INTO stock (sku, qty) VALUES ('A001', 100)
ON CONFLICT (sku) DO UPDATE SET qty = stock.qty + 100;

INSERT INTO stock (sku, qty) VALUES ('A002', 1)
ON CONFLICT (sku) DO NOTHING;          -- 幂等插入：冲突就忽略

-- SQL Server / Oracle：MERGE 语句
MERGE INTO stock t
USING (SELECT 'A001' AS sku, 100 AS qty) s
ON t.sku = s.sku
WHEN MATCHED THEN UPDATE SET t.qty = t.qty + s.qty
WHEN NOT MATCHED THEN INSERT (sku, qty) VALUES (s.sku, s.qty);
```

- MySQL 的 `ON DUPLICATE KEY UPDATE` 不指定冲突键（任何唯一键撞上都触发）；PG 的 `ON CONFLICT (col)` 可以精确指定冲突目标
- 引用表中旧值：MySQL 直接写列名 `qty = qty + 100`；PG 用 `stock.qty`

### REPLACE INTO 的坑（MySQL）

`REPLACE INTO` 遇到主键/唯一键冲突时是**先 DELETE 旧行、再 INSERT 新行**：

- 自增 id 会变（新分配）
- 触发 DELETE 触发器
- 关联的级联删除（ON DELETE CASCADE）可能被意外触发

一般都用 `INSERT … ON DUPLICATE KEY UPDATE` 代替它。

# 批量导入（数据量大时的正道）

```sql
-- MySQL：LOAD DATA（最快）或多值 INSERT，配合一次 COMMIT
LOAD DATA INFILE '/path/data.csv' INTO TABLE student
FIELDS TERMINATED BY ',' LINES TERMINATED BY '\n' IGNORE 1 LINES;

-- PostgreSQL：COPY（远快于逐条 INSERT）
COPY student FROM '/path/data.csv' WITH (FORMAT csv, HEADER true);
```

- 逐条 INSERT + 每条一个事务是最慢的写法；把大批数据包进一个事务、或用上面的批量通道，速度差几个数量级
- 导入大量数据时可先删除/禁用辅助索引，导完再重建（见[[HydraLib/Documents/Structured Notes/02.计算机基础/数据库系统/SQL 实践/索引与执行计划|索引与执行计划]]）

# 注意事项

- ❌ UPDATE / DELETE 忘写 WHERE（线上事故 Top1）；先 SELECT 同条件确认再改写
- ❌ 把 REPLACE INTO 当普通 UPSERT 用（副作用见上）
- ❌ MySQL UPDATE 里直接子查询目标表（1093 报错，套一层派生表）
- ❌ 循环里逐条 INSERT（改为多值 INSERT / COPY / 批量绑定）
- ❌ TRUNCATE 前没意识到它在 MySQL 里不可回滚
- ✅ 幂等写入优先 `ON CONFLICT … DO NOTHING / DO UPDATE`（PG / SQLite）语义最清晰
- ✅ 删除大量数据分批删（`DELETE … LIMIT 1000` 循环，MySQL 支持），避免长事务和大回滚
