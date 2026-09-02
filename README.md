# FitTrack · 个人运动与热量管理

本地运行的个人运动记录软件。记录每日运动，估算 **基础代谢 BMR**、**有氧/力量运动消耗**、**每日总消耗**，并跟踪体重与训练趋势。数据全部保存在本机，**不上传任何服务器**，隐私可控。

> ⚠️ 所有热量结果（BMR / TDEE / 运动消耗）均为**估算值**，非医学精确测量，仅供个人长期趋势参考。

---

## 功能

| 模块 | 说明 |
| --- | --- |
| 首页 Dashboard | 今日体重 / BMR / 运动消耗 / 预计总消耗，近 14 天消耗构成趋势，5 秒看懂"我今天消耗了多少" |
| 个人资料 | 性别、年龄、身高、体重、目标体重、体脂率、活动水平；自动算 BMI / BMR / TDEE |
| 有氧运动 | 跑步 / 快走 / 爬坡 / 骑行 / 跳绳 / 游泳 / 椭圆机 / 划船机，按 MET 估算消耗 |
| 力量训练 | 高位下拉 / 绳索划船 / 深蹲 / 硬拉 / 卧推 / 肩推 / 腿举 / 腿屈伸 / 二头弯举 / 三头下压；训练量 = Σ(重量×次数)；支持自定义动作 |
| 今日训练 | 当天全部记录、明细、总时长 / 消耗 / 训练量，可编辑删除 |
| 历史记录 | 月历 + 近 7/30/90 天范围，快速查看任意一天 |
| 数据统计 | 体重趋势、每日消耗构成、每周次数/时长、力量总量、单动作重量变化；支持 7/30/90 天切换 |
| 目标 | 目标体重 / 每周次数 / 时长 / 消耗 / 单动作目标重量，显示完成百分比 |
| 数据管理 | 本地保存、JSON 导出/导入、CSV 导出（有氧/力量/体重），防升级丢数据 |

---

## 技术栈

- **React 18 + TypeScript + Vite** — 构建快、易维护、可打包为桌面/移动端
- **Zustand** — 轻量状态管理，UI 与计算逻辑分离
- **Recharts** — 趋势图（面积/折线/柱状）
- **Tailwind CSS** — 移动优先的简洁仪表盘样式
- **localStorage + 版本化仓库层** — 零后端、零网络，刷新不丢数据
- **Vitest** — 全部关键计算（BMR/MET/力量/TDEE/统计）均有单元测试

计算逻辑（纯函数）与 UI 完全解耦，位于 `src/lib/calc/`；持久化抽象位于 `src/lib/storage/`；运动库（可扩展）位于 `src/data/`。

---

## 快速开始

```bash
npm install          # 安装依赖
npm run dev          # 本地开发（默认 http://localhost:5173）
npm run build        # 生产构建，产物在 dist/
npm run preview      # 预览构建产物
npm test             # 运行单元测试（114 个用例）
npm run typecheck    # TypeScript 类型检查
```

### 在手机上使用（推荐方式）

1. 电脑上 `npm run build`，将 `dist/` 部署到任意静态托管（或本地用 `npx serve dist`）。
2. 安卓 Chrome 打开页面 → 菜单 → **"安装应用" / 添加到主屏幕**，即可像 App 一样全屏使用。
3. 数据保存在手机浏览器本地，无需联网。

> 当前已内置 PWA manifest（`public/manifest.webmanifest`）。补充 `icons` 图标后可获得更完整的"可安装"体验。

### 打包为原生安卓 APK（可选）

用 Capacitor 将 Web 产物封装为安卓应用（数据改为 Capacitor 的本地存储）：

```bash
npm install -D @capacitor/core @capacitor/cli @capacitor/android
npx cap init FitTrack com.fittrack.app --web-dir=dist
npx cap add android
npx cap sync android
# 用 Android Studio 打开 android/ 编译签名后安装
```

### 打包为 Windows 桌面（可选）

用 Tauri（体积小、性能好）：`npm run build` 后用 Tauri 包裹 `dist/`；或临时用 `npm run preview` 在桌面浏览器使用。

---

## 数据存储与隐私

- 全部数据写入浏览器 `localStorage`，key 前缀 `fittrack.data.v1`，每次保存保留上一份快照用于回滚。
- 无任何网络请求、无账号系统。
- 升级或换设备前，请在「设置 → 数据管理」导出 JSON 备份，再用「导入 JSON」恢复。

---

## 目录结构

```
fittrack/
├─ src/
│  ├─ lib/calc/        # 纯计算（bmr/tdee/met/strength/stats/date/validation）
│  ├─ lib/storage/     # 仓库层 + 迁移 + 导入导出（JSON/CSV）
│  ├─ data/            # 运动数据库（可扩展）
│  ├─ store/           # Zustand 数据层 + 派生 Hook
│  ├─ components/      # 布局、UI 原语、图表封装
│  ├─ pages/           # 7 个页面
│  └─ types/           # 全局类型（数据唯一真相来源）
├─ docs/               # 数据结构说明、计算公式说明
├─ tests（src/**/*.test.ts）
└─ public/manifest.webmanifest
```

---

## 测试结果

```
Test Files  6 passed
     Tests  114 passed   (bmr 14 / met 22 / strength 22 / storage 18 / stats 24 / validation 14)
```

---

## 已知约定与口径

1. **基础代谢与运动消耗不重复**：首页总消耗 = BMR + 运动**净**消耗 + TEF。运动消耗采用净 MET（MET−1），已扣除该时段的基础代谢部分。
2. **TDEE 是另一套口径**：TDEE = BMR × 活动系数，已内含日常活动与运动，**不可**再与运动消耗相加。
3. **有氧 vs 力量口径不同**：有氧用 MET 法；力量用"分段间歇模型"（做功段+休息段分别计 MET），通常低于有氧，属正常。
4. **所有热量均标记"估算"**。

---

## 安卓打包（APK）

本项目通过 Capacitor 8 封装为安卓应用。成品：`FitTrack-debug.apk`（调试签名，可直接侧载安装）。

### 环境要求
- Node.js 18+（构建 Web 资源）
- JDK 17/21（`JAVA_HOME` 指向 JDK 根目录）
- Android SDK：`platform-tools` + `platforms;android-35` + `build-tools;35.0.0`
- Capacitor 依赖已安装（`@capacitor/core`、`@capacitor/cli`、`@capacitor/android`）

### 标准流程
```bash
npm run build                 # 1. 构建 Web 资源到 dist/
npx cap sync android          # 2. 同步到 android/ 原生工程
cd android
./gradlew assembleDebug       # 3. 生成调试版 APK
```
产物路径：`android/app/build/outputs/apk/debug/app-debug.apk`

### 安装到手机
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
或直接把 `app-debug.apk` 传到手机，在「设置 → 安全」允许未知来源后点击安装。

### 本机注意事项（可复现）
- `android/local.properties` 中已写入 `sdk.dir`（指向本机 Android SDK），AGP 依赖它定位 SDK。
- `android/gradle/wrapper/gradle-wrapper.properties` 的 `distributionUrl` 指向本地 Gradle 包（`file:///D:/gradle-cache/gradle-8.14.3-all.zip`），避免重复联网下载。换机器时改回 `https://services.gradle.org/distributions/gradle-8.14.3-all.zip` 即可。
- 在国内网络下，Gradle 分发版与依赖建议使用腾讯云/华为云等镜像，或用支持断点续传的方式拉取。
- 发布正式版需配置签名（`build.gradle` 中 `signingConfigs`）后执行 `./gradlew assembleRelease`。

### 发布正式版（release 签名）

本机已生成自签名密钥库，可直接产出可安装的发布版 APK。

**密钥库位置**：`android/fittrack-release.keystore`（PKCS12）
**别名**：`fittrack`　**有效期**：10000 天
**证书 SHA-256**：`88:A9:4F:EE:58:7A:BA:9E:57:AA:00:74:2F:52:C4:CE:4C:F9:93:AD:6D:56:F8:2D:E5:D2:33:77:DE:90:B7:70`

> ⚠️ **密钥与口令保管（重要）**
> - 当前密钥库口令与密钥口令均为开发默认值 `FitTrack@2026`，**上线前务必用 `keytool -storepasswd` / `-keypasswd` 修改**，并单独离线保存 keystore 文件。
> - 一旦 keystore 丢失，同一应用将无法再用原签名更新，**所有已安装用户必须卸载重装**。请把它当作不可再生资产。
> - `build.gradle` 的 `signingConfigs` 优先读取环境变量 `KEYSTORE_PASSWORD` / `KEY_PASSWORD`，未设置才回退到开发口令——提交仓库前请勿把真实口令写死。

**重新生成密钥库（如需）**：
```bash
keytool -genkeypair -v ^
  -keystore android/fittrack-release.keystore -alias fittrack ^
  -keyalg RSA -keysize 2048 -validity 10000 ^
  -dname "CN=FitTrack Dev, OU=Development, O=FitTrack, L=Shanghai, ST=Shanghai, C=CN"
```

**构建与校验**：
```bash
cd android
export KEYSTORE_PASSWORD='你的口令' KEY_PASSWORD='你的口令'
./gradlew assembleRelease
# 产物：android/app/build/outputs/apk/release/app-release.apk
"$ANDROID_HOME/build-tools/35.0.0/apksigner.bat" verify --print-certs \
  android/app/build/outputs/apk/release/app-release.apk
```
成品已复制到仓库根目录：`FitTrack-release.apk`（3.37 MB，自签名）。
