# ARMOIR 简橱 · 移动端软件架构与技术框架文档

> 本文档对应已落地的手机端工程 [mobile-app/](mobile-app/)，完整说明 **ARMOIR 简橱（v1.0 Local-First）** 的分层架构、页面状态机、数据模型、零幻觉图像处理管线、原生能力桥接、代码质量审查结论以及打包安装到安卓手机的实操路径。

---

## 1. 总体分层架构图

ARMOIR 简橱采用 **「Local-First 本地优先 + 分层解耦 + Capacitor 原生桥接」** 架构，保证零服务器运维、离线秒开、100% 隐私掌控，同时通过接口抽象层随时平滑升级到云同步或远端高精度 BiRefNet 抠图。

```mermaid
flowchart TD
    subgraph UI["表现层 Presentation Layer (src/ui & src/styles)"]
        A1["appController.ts<br/>四态视图状态机 & 弹窗编排"]
        A2["themeEngine.ts<br/>动态 CSS Token & 状态栏深浅联动"]
        A3["svgArt.ts / dialogs.ts<br/>建筑柜图线稿 · 衣物矢量 · 应用内弹窗"]
        A4["app.css<br/>100dvh 全面屏 · Safe-Area · 3D 双向柜门"]
    end

    subgraph SVC["领域与服务层 Domain & Services Layer (src/services)"]
        B1["filterEngine.ts<br/>空间联动筛选 · 多币种账本 · 绝不覆盖手填预填"]
        B2["studioProcessor.ts<br/>零幻觉纯抠图 · 自动白平衡 · 主色/季节识别"]
        B3["nativeBridge.ts<br/>原生相机 · 多选相册 · 触感反馈 · 返回键栈 · 分享"]
    end

    subgraph DATA["本地数据层 Local-First Data Layer (src/data & src/types)"]
        C1["domain.ts<br/>严格 TypeScript 领域实体定义"]
        C2["db.ts (WardrobeRepository)<br/>IndexedDB 双表持久化 + 内存图缓存 + JSON 完整备份"]
        C3["constants.ts / seed.ts<br/>12 色系 · 6 类柜格模块 · 4 套精选皮肤 · 初始档案"]
    end

    subgraph RUNTIME["移动端运行壳 Native & PWA Runtime"]
        D1["Capacitor 7 Android 原生壳<br/>(android/ · 7 个原生插件 · 3号图标 · 冷白启动页)"]
        D2["PWA 离线运行时<br/>(manifest.webmanifest + Service Worker sw.js)"]
        D3["可选外部扩展接口<br/>(BiRefNet / Remove.bg 抠图代理 & 轻量化识图 API)"]
    end

    UI --> SVC
    SVC --> DATA
    A1 --> A2
    A1 --> A3
    B3 --> D1
    B3 --> D2
    B2 -. "选填 HTTPS 扩展" .-> D3
    C2 --> D1
```

---

## 2. 工程目录与模块职责清单

```text
f:\e-closet\
├── PRD_e-closet_v1.0.md                 # 产品需求文档（v1.5 MVP 定稿）
├── ARCHITECTURE.md                      # 本文档：软件总体架构与框架说明
├── prototype/                           # 零依赖纯静态交互原型（双击 index.html 即看）
├── .github/workflows/android-apk.yml    # GitHub Actions 云端自动测试 & 编译 Android APK
└── mobile-app/                          # 正式手机端移动应用工程
    ├── capacitor.config.ts              # Capacitor 应用标识 (com.armoir.closet / ARMOIR 简橱)
    ├── index.html                       # 全面屏移动容器 + PWA Manifest + 全部弹窗骨架
    ├── public/
    │   ├── manifest.webmanifest         # PWA 安装清单（独立全屏 + 3号图标）
    │   ├── sw.js                        # 离线缓存 Service Worker
    │   └── icons/                       # 192/512/maskable PNG 图标 + SVG + 纯透明 Armoir 手写字标
    ├── src/
    │   ├── main.ts                      # 启动入口：挂载 IndexedDB、隐藏 Splash、注册 SW
    │   ├── types/domain.ts              # 全站强类型数据契约（Garment / Space / Zone / Style / Backup）
    │   ├── data/
    │   │   ├── constants.ts             # 业务常量（品类、12色系、多币种汇率、6类模块、4套内置主题）
    │   │   ├── seed.ts                  # 首次启动的买手店示例数据（3个衣柜、8件单品）
    │   │   └── db.ts                    # IndexedDB 本地存储引擎（meta + images 双 ObjectStore + 备份导入导出）
    │   ├── services/
    │   │   ├── filterEngine.ts          # 纯函数核心逻辑：空间联动过滤、跨币种排序统计、非覆盖预填
    │   │   ├── studioProcessor.ts       # 零幻觉图像精修引擎：压缩、边缘漫水去背、白平衡、3:4 合成与主色分析
    │   │   └── nativeBridge.ts          # 统一原生桥接层：屏蔽 Android Native 与 Web/PWA 差异
    │   ├── ui/
    │   │   ├── appController.ts         # 移动端主控制器：视图状态机、手势滑块、硬件返回键栈、事件绑定
    │   │   ├── themeEngine.ts           # 动态主题引擎：冷白/暖纸/暗房自动对比度 + 原生状态栏联动
    │   │   ├── svgArt.ts                # 6 类实体衣柜线稿 & 8 件内置单品矢量图
    │   │   └── dialogs.ts               # Promise 化应用内编辑风弹窗（彻底消灭原生 alert/confirm/prompt）
    │   └── styles/app.css               # 移动全面屏样式、Safe-Area 适配、3D 双向双面柜门、手写字标 Mask
    ├── tests/                           # Vitest 自动化测试套件（18 项单元 + 端到端 DOM 集成测试）
    └── android/                         # Capacitor 生成的完整原生 Android Gradle 工程（含定制图标与启动页）
```

---

## 3. 核心交互状态机与返回键导航栈

应用内部维持清晰的单向视图状态机，并完整接入 Android 实体/手势返回键（`@capacitor/app`），按层级依次收起弹窗 → 返回品类浮卡 → 合上衣柜门 → 退出应用。

```mermaid
stateDiagram-v2
    [*] --> ClosedDoors: 启动 App (冷白 Splash 淡出)
    ClosedDoors --> CategoryHub: 点击「打开衣橱」<br/>(3D 双面柜门展开 + 触感反馈)
    CategoryHub --> ClosedDoors: 点击顶栏「关门」/ 返回键<br/>(3D 反向合门动画)

    CategoryHub --> Gallery: 点击品类浮卡<br/>(自动锁定当前衣柜空间联动)
    CategoryHub --> BlueprintDIY: 点击「编辑内景」或顶栏「柜图」

    Gallery --> CategoryHub: 点击「← 种类」/ 返回键
    Gallery --> GarmentDetail: 点击任意单品卡片

    GarmentDetail --> Gallery: 点击「← 返回衣橱」/ 返回键
    GarmentDetail --> EditHangtag: 点击「编辑吊牌」
    GarmentDetail --> BlueprintDIY: 点击「找到它」<br/>(跳转对应衣柜 + 3秒定位高亮)

    BlueprintDIY --> Gallery: 点击任意衣柜分区<br/>(筛选该分区全部单品)
    BlueprintDIY --> CategoryHub: 点击「← 种类」/ 返回键

    ClosedDoors --> CaptureFlow: 录入按钮
    CategoryHub --> CaptureFlow: 底部「+ 录入」或奇数补位卡
    Gallery --> CaptureFlow: 底部「+ 录入」
    CaptureFlow --> Gallery: 确认入库<br/>(默认归入当前衣柜 + 异步棚拍)
```

---

## 4. 本地优先数据架构（IndexedDB Schema）

为了彻底突破 `localStorage` 仅 `5MB` 的上限（真实手机照片拍 10 件就会写满），正式手机端采用 **IndexedDB 双仓库分离存储**（`armoir_wardrobe_db`）：

| ObjectStore | Key 格式 | 存储内容 | 设计目的 |
| :--- | :--- | :--- | :--- |
| **`meta`** | `app_state` | `AppState` 结构化 JSON（`spaces`、`zones`、`garments` 元数据、`visualStyles`、`settings`） | 体积极小（几十 KB），读写毫秒级，结构升级通过 `normalizeAppState()` 兜底 |
| **`images`** | `img_orig_<id>` / `img_studio_<id>` | 压缩后的原图 JPEG（`≤1200px`）与零幻觉透明棚拍 PNG（`750×1000`） | 独立存放大体积图片数据，支持上千件实拍衣物；「满意并删原图」与「删除单品」均同步物理清理对应 Key |

- **数据可迁移性**：通过 `exportBackup()` / `importBackup()` 导出自包含 `.json` 备份包（内含结构化档案与全部引用图片）；导入前先完整校验结构与 CSS 色值合法性，通过后再原子覆盖本机数据。

---

## 5. 零幻觉图像精修与异步预填管线

严格执行已拍板的 **「零幻觉、极低成本、绝不覆盖用户手填」** 原则：

```mermaid
sequenceDiagram
    participant U as 用户手机 (相机/相册 ≤9张)
    participant NB as nativeBridge.ts
    participant SP as studioProcessor.ts
    participant DB as IndexedDB (db.ts)
    participant UI as 画廊 / 吊牌页

    U->>NB: 拍照或批量选图
    NB->>SP: compressPhotoDataUrl (压缩至 ≤1200px)
    SP->>DB: 立即写入原图 img_orig_xxx & 创建 Garment
    DB-->>UI: 秒级入库上墙（显示“棚拍处理中...”）

    par 异步分支 1：轻量化自动预填
        SP->>SP: 远端识图 API（若配置）或本地中心区域主色+季节分析
        SP->>DB: applyNonOverwritePrefill()（跳过 manual_touched_fields）
        DB-->>UI: 实时刷新吊牌与编辑表单徽标
    and 异步分支 2：零幻觉棚拍精修
        SP->>SP: 远端精准抠图 API（若配置）或本地边缘漫水去背 + 灰世界白平衡 + 3:4 阴影装裱
        SP->>DB: 写入 img_studio_xxx & 标记 ai_status = succeeded
        DB-->>UI: 切换棚拍封面，详情页解锁 Before/After 拖拽对比与「满意并删原图」
    end
```

---

## 6. 实机运行与打包安装到安卓手机指南

### 方式 A · 零环境云端自动打 APK（最推荐，无需本机装 Android Studio）
1. 将仓库推送到你的 GitHub（私有仓库也可）；
2. 打开 GitHub 仓库的 **Actions** → 选择 **Build ARMOIR Android APK** → 点击 **Run workflow**；
3. 等待约 3 分钟，直接下载产物 **`ARMOIR-android-debug-apk`** 解压得到 `app-debug.apk`，传到你的安卓手机安装即可。

### 方式 B · 局域网手机浏览器立刻全屏安装体验（PWA，30 秒上手）
在当前 Windows 电脑终端执行：
```powershell
cd f:\e-closet\mobile-app
npm run dev
```
手机与电脑连同一个 Wi-Fi，用安卓手机浏览器访问终端输出的局域网地址（如 `http://192.168.x.x:5173`），点击浏览器菜单 **「添加到主屏幕」**，即可获得带 3 号深靛蓝图标的全屏离线体验。

### 方式 C · 本地直接编译安卓 APK（若后续安装 JDK 21 + Android Studio）
```powershell
cd f:\e-closet\mobile-app
npm run cap:sync
cd android
.\gradlew.bat assembleDebug
# 输出路径: mobile-app\android\app\build\outputs\apk\debug\app-debug.apk
```

---

## 7. 后续演进扩展点（预留架构口子）

1. **云端高精度抠图接入（零改代码）**：在手机端 **「我的 → 棚拍接口配置」** 中直接填入 Remove.bg 或自建 BiRefNet 云函数 URL + Key，复杂卧室背景立刻升级发丝级纯抠图。
2. **多端云同步（v1.5）**：只需新增一个实现相同读写契约的 `SupabaseSyncAdapter` 挂载在 `WardrobeRepository` 外层，上层 UI 与 `filterEngine` 无需改动。
3. **iOS 打包（v1.5）**：运行 `npx cap add ios` 即可复用全部 `src/` 代码与 7 个原生插件，通过 Xcode / Codemagic 上架 TestFlight。
