<div align="center">
  <br />
  <img src="mobile-app/public/icons/armoir-icon.svg" alt="ARMOIR App Icon" width="68" height="68" />
  <br /><br />
  <img src="mobile-app/public/icons/armoir-wordmark.png" alt="Armoir" width="210" />
  <p><strong>ARMOIR · 简橱</strong> — 建筑冷白极简风 · Local-First 私人数字衣橱手机应用</p>

  <p>
    <a href="https://github.com/lyj990615/armoir-closet/actions/workflows/android-apk.yml">
      <img src="https://github.com/lyj990615/armoir-closet/actions/workflows/android-apk.yml/badge.svg" alt="Build Android APK" />
    </a>
    <img src="https://img.shields.io/badge/Platform-Android%20%7C%20PWA%20%7C%20iOS%20Ready-23436B" alt="Platform" />
    <img src="https://img.shields.io/badge/Stack-TypeScript%20%2B%20Vite%20%2B%20Capacitor%207-12161B" alt="Stack" />
    <img src="https://img.shields.io/badge/Storage-Local--First%20IndexedDB-4B6350" alt="Storage" />
  </p>
</div>

---

## ✨ 产品理念

**ARMOIR 简橱** 是一款主打 **「建筑冷白极简美学 + 实体买手店吊牌感」** 的私人数字衣橱应用。  
告别花哨拟物木纹与杂乱居家床拍，以克制的秩序与零幻觉图像处理，帮你把衣柜变成一本随时可翻阅、可检索、可精准定位的私人服装档案册。

- **主视觉体系**：默认采用「建筑冷白 `#FFFFFF` · 冷浅灰 `#F4F6F8` · 深靛蓝 `#23436B`」配色，并内置「暖纸吊牌」「静谧水泥画廊」「胶片暗房」等精选主题与自由 DIY 视觉工坊。
- **隐私与速度优先（Local-First）**：全部衣物数据与高清实拍/棚拍图片均存储在设备本地 **IndexedDB**，无需登录、离线秒开，并支持一键导出/导入含照片的完整 `.json` 备份包。

---

## 🎯 核心功能

| 模块 | 核心体验说明 |
| :--- | :--- |
| **🚪 3D 双向双开柜门入场** | 启动呈现纯白建筑双开衣柜门与手写主标 `Armoir`；点击「打开衣橱」触发 3D 双面柜门展开动画，支持随时合门重温仪式感 |
| **🗂️ 空间联动模糊内景品类页** | 推开门后，背景实时映射你真实衣柜的柔和模糊内景，前景浮出磨砂「衣服种类卡」；切换不同衣柜（主卧/玄关/次卧）实时联动过滤品类 |
| **📷 拍照 / 批量导入 & 零幻觉棚拍** | 支持原生相机直拍与相册多选（≤9 张）；默认内置 100% 离线**零幻觉纯抠图 + 自动白平衡 + 3:4 棚拍装裱**（绝不篡改衣服印花与细节），亦支持在设置中零代码接入 Remove.bg / BiRefNet 接口 |
| **🏷️ 买手店纸质吊牌档案卡** | 记录编号（`NO. 000X`）、购买时间/价格/币种/地点、品牌尺码、两级衣橱位置、状态、备注与标签；内置 **Before/After 滑块对比** 与「满意并彻底销毁杂乱原图」隐私保护 |
| **📍 「找到它」精准衣柜定位** | 在任意单品吊牌点击「找到它」，自动跳转到对应衣柜格局图并对所在分区执行 3 秒柔和呼吸高亮定位 |
| **🧱 双 DIY 自定义体系** | **实体衣柜格局 DIY**（1–4 列、4 套模板、6 类建筑线稿模块自由增删改序） + **电子衣橱视觉样式工坊**（画布、卡底、强调色、边框圆角、展示字段与深浅状态栏自动适配） |

---

## 📦 下载与运行指南

### 1. 直接下载安卓 `.apk` 安装包（免本地编译环境）
1. 进入本仓库顶部 **[Actions](https://github.com/lyj990615/armoir-closet/actions)** → 点击最新一次绿色通过的 **Build ARMOIR Android APK**
2. 滑到页面底部 **Artifacts** → 下载 **`ARMOIR-android-debug-apk`**
3. 解压得到 `ARMOIR-debug.apk`，发送至安卓手机安装即可使用

### 2. 本地开发 & 手机浏览器 PWA 预览
环境要求：`Node.js 20+`

```bash
cd mobile-app
npm install

# 局域网启动（手机连同一 Wi-Fi 打开终端提示的地址，可“添加到主屏幕”全屏使用）
npm run dev

# 严格类型检查 & 自动化测试（18 项单元测试 + 端到端 DOM 集成测试）
npm run typecheck
npm test

# 构建生产包并同步至 Capacitor Android 工程
npm run cap:sync
```

### 3. 本地编译 Android APK（可选，需 JDK 21 + Android SDK）
```bash
cd mobile-app/android
./gradlew assembleDebug
# 输出产物：mobile-app/android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 🗂️ 仓库结构与文档导航

```text
.
├── mobile-app/                         # 正式手机端应用（TypeScript + Vite + Capacitor 7 Android + PWA）
│   ├── src/types/                      # 强类型领域模型契约
│   ├── src/data/                       # Local-First IndexedDB 双仓存储引擎、常量与初始示例
│   ├── src/services/                   # 筛选/跨币种账本引擎、零幻觉图像棚拍管线、Capacitor 原生桥接
│   ├── src/ui/                         # 四态视图状态机、动态主题引擎、建筑线稿、应用内弹窗
│   ├── tests/                          # Vitest 单元测试与端到端交互集成测试
│   └── android/                        # 完整原生 Android Gradle 工程（含定制图标与冷白启动屏）
├── prototype/                          # 零构建依赖的纯 HTML/CSS/JS 交互原型（双击 index.html 即看）
├── .github/workflows/android-apk.yml   # GitHub Actions 自动测试与 Android APK 构建流水线
├── ARCHITECTURE.md                     # 详细软件分层架构、状态机、IndexedDB 与图像管线说明
└── PRD_e-closet_v1.0.md                # 完整产品需求文档（v1.5 MVP）
```

- 📐 **架构与技术框架文档**：查看 [ARCHITECTURE.md](ARCHITECTURE.md)
- 📋 **产品需求文档（PRD）**：查看 [PRD_e-closet_v1.0.md](PRD_e-closet_v1.0.md)
- 🖥️ **零依赖静态交互原型**：本地双击打开 `prototype/index.html`

---

## 🗺️ 路线图（Roadmap）

- [x] **v1.0 Local-First 移动版**：3D 开柜门、空间联动品类浮卡、IndexedDB 双仓与 JSON 完整备份、零幻觉离线棚拍、双 DIY 工坊、Android 原生打包 CI
- [ ] **v1.1 体验增强**：极简买手店分享海报、穿着打卡与单次穿着成本（CPW）统计
- [ ] **v1.5 多端扩展**：可选云端同步适配器（Supabase）、iOS TestFlight 打包与高阶 AI 平铺/立体塑形模式
