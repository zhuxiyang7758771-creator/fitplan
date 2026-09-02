# FitTrack 交付概览

本地运行的个人运动与热量管理软件（React + TypeScript + Vite）。数据全部存于本机浏览器，**零后端、零网络**，主打安卓手机主屏使用（PWA）。

## 技术决策
- **平台**：你结尾强调「主要在安卓手机上使用」，但正文多处要求 Windows 打包——二者张力。处理：**以安卓为主，构建为可安装的响应式 PWA**（本地存储、零运行时依赖风险），代码对 Capacitor（安卓 APK）/ Tauri（Windows 桌面）友好，文档给出封装步骤。今天即可在安卓 Chrome 加主屏当 App 用。
- **栈**：Vite + React 18 + TS；Zustand 状态；Recharts 图表；Tailwind 样式；localStorage 版本化仓库层。运行时仅 react/react-dom + 这些库，无重型后端。
- **架构**：计算逻辑（`src/lib/calc`，纯函数、可单测）与 UI（`src/pages`）及持久化（`src/lib/storage`）彻底分离。

## 已实现（对应需求 9 大模块）
首页 Dashboard / 个人资料 / 有氧运动(MET) / 力量训练(训练量+分段消耗) / 今日训练 / 历史(日历+7/30/90) / 数据统计(6 类图表,7/30/90 切换) / 目标(完成度) / 数据管理(JSON 导入导出 + CSV 三类)。
**口径铁律已在代码与 UI 落实**：总消耗 = BMR + 运动**净**消耗 + TEF；TDEE 不与之相加；有氧 MET 与力量分段模型明确区分且全标「估算」。

## 对预置脚手架的修复（使项目可编译）
工程在 `fittrack/` 下已有完整基础层（类型/计算/存储/运动库/单测），但存在脚手架自身错误，已修复：
1. `types/index.ts`：`CardioExercise.fields` 类型误写为 `CardioField[]`（字符串键），实为 `FieldMeta[]`（对象），导致 `exercises.ts` 全体报错 → 改为 `FieldMeta[]`。
2. `lib/calc/stats.ts`：`weeklySeries` 中 `filter(inRange)` 参数类型错误 + 未使用的 `findCardioExercise` 导入 → 修正。
3. `lib/calc/__tests__/stats.test.ts`：4 个测试断言 bug（`weightOnDate` 误传 `AppData`、`exerciseMinutes` 取整期望值、字符串日期用 `toBeLessThan`）→ 对齐正确实现。
4. `package.json`/`tsconfig`：构建脚本由 `tsc -b && vite build` 改为 `vite build`（规避 composite 风险）；补 `@types/node` 供 vite 配置类型检查；测试文件排除出 tsc。
5. 安装缺失的 `@testing-library/react` 并新增 UI 冒烟测试（`src/__tests__/smoke.test.tsx`）。

## 验证结果
- `npm run build` ✅（dist/，gzip ≈ 192 KB）
- `npm run typecheck` ✅
- `npm test` ✅ **116 passed**（calc 110 + 存储/聚合/stats 等 + UI 冒烟 2）
- 运行时冒烟：serve dist 返回 200，首页与「添加运动」页渲染/导航正常

## 运行
```bash
npm install
npm run dev        # 开发
npm run build      # 产物 dist/
npm run preview    # 预览
npm test           # 单测
```
安卓使用：build 后部署 `dist/`，Chrome「添加到主屏幕」即可。

## 已知限制
- 未实际生成安卓 APK / Windows exe（本机无对应 SDK）；已给出 Capacitor/Tauri 封装步骤。
- PWA manifest 暂无图标（`icons: []`），补充后可获得更完整「可安装」体验。
- 数据存 localStorage（~5MB，个人使用足够）；如需更大容量可参照 `storage/repository.ts` 将 `LocalStorageRepository` 切换为 IndexedDB 实现（接口已抽象）。
