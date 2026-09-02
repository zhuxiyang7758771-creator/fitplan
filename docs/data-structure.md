# FitTrack 数据结构说明

数据结构的**唯一真相来源**是 `src/types/index.ts`。运行期全量数据聚合在 `AppData` 对象中，由 `src/lib/storage/` 负责持久化、迁移与导入导出。

---

## 顶层对象 `AppData`

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `schemaVersion` | `number` | 数据结构版本，用于升级迁移 |
| `profile` | `Profile` | 身体资料 |
| `weights` | `WeightEntry[]` | 每日体重记录 |
| `cardio` | `CardioEntry[]` | 有氧运动记录 |
| `strength` | `StrengthEntry[]` | 力量训练记录 |
| `customExercises` | `Exercise[]` | 用户自定义运动（内置不可改，自定义追加于此） |
| `goals` | `Goals` | 目标设置 |
| `settings` | `Settings` | 偏好设置 |
| `meta` | `{ createdAt, lastBackupAt? }` | 元信息 |

> 日期统一用 `YYYY-MM-DD`（本地时区）字符串，避免 UTC 偏移导致跨天错误。

---

## 关键类型

### `Profile`
`gender` · `age` · `heightCm` · `currentWeightKg` · `targetWeightKg` · `bodyFatPct?` · `activityLevel`（`sedentary|light|moderate|active|very_active`）· `bmrFormula`（`mifflin|katch|harris`）· `updatedAt`

### `CardioEntry`
`date` · `exerciseId` · `durationMin` · `distanceKm?` · `speedKmh?` · `inclinePct?` · `avgHeartRate?` · **`weightSnapshotKg`**（记录时体重快照，保证历史可复现）· **`metSnapshot?`**（记录时 MET 快照，运动库条目变更/删除后仍可复现）· `note?`

### `StrengthEntry`
`date` · `exerciseId` · **`sets: StrengthSet[]`**（`{weightKg, reps}`）· `restSec` · `note?` · `weightSnapshotKg`

### `Exercise`（联合类型）
- `CardioExercise`：`id` · `name` · `type:'cardio'` · `baseMet` · `metModel`（`running|walking|cycling|fixed`）· `fields: FieldMeta[]` · `metSource` · `custom?`
- `StrengthExercise`：`id` · `name` · `type:'strength'` · `muscleGroup` · 默认组/次/休息 · `metLight/Moderate/Vigorous` · `custom?`

### `Goals` / `Settings`
目标含 `targetWeightKg / weeklySessions / weeklyMinutes / weeklyCalories / strengthTarget?`。设置含 `unit / weekStartsOn / showTef`。

---

## 聚合结果（计算层产出，不持久化）

- `DailySummary`：单日体重、BMR、运动消耗、TEF、总消耗、运动时长、训练次数、力量训练量。
- `WeekSummary`：周期内次数、消耗、时长、力量总量。
- 趋势序列：`WeightPoint` / `CaloriePoint` / `WeekPoint` / `VolumePoint` / `ExerciseProgressPoint`。

---

## 持久化与迁移

- **主存储** `fittrack.data.v1`，**备份** `fittrack.data.v1.bak`。每次 `save` 先把上一份成功数据转存为备份再写主数据，读取失败时自动回退备份，绝不白屏。
- 读取/导入任意来源数据都经过 `sanitizeData()` 深度清洗（丢弃单条脏记录而不污染整体），再经 `migrate()` 升到当前 `SCHEMA_VERSION`。
- 新增字段时只需：在 `SCHEMA_VERSION` +1 并在 `migrations.ts` 注册一个幂等迁移函数，旧数据即可无缝升级。

### JSON 导出格式
```json
{
  "app": "FitTrack",
  "exportedAt": "2026-...",
  "schemaVersion": 1,
  "data": { "...": "完整 AppData" }
}
```
导入时兼容「裸 data」与「带外壳 bundle」两种结构。CSV 导出含 UTF-8 BOM 并对首字符 `=+-@` 做转义，防御公式注入。
