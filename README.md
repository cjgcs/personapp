# CJA · Android & iOS 移动端客户端

基于 [`cjgcs/aether-hub`](https://github.com/cjgcs/aether-hub) 打造的原生双端混合外壳 App（Android Kotlin + iOS Swift，桌面名称 **CJA**，包名 / Bundle ID `com.cjgcs.aetherhub`），完整保留 6 大看板模块（总览封面、效率工作台、全球重大事件、每日新闻、老黄历与历史、今天吃什么），并共享同一份前端静态资源与一键同步脚本。

## 核心特性（Android & iOS 双端对齐）

- **离线内置秒开 + 同源云同步**：前端静态资源打包在安装包内（`app/src/main/assets/web/`），无网也可秒开完整使用；`/api/sync`、`/api/weather`、`/api/rates`、`/api/notify-email` 分别通过 Android 同源拦截 / iOS 本地回环代理直连 `https://kb.033330.xyz`（零 CORS 跨域问题），并支持在设置中自定义后端域名。
- **网页前端免重装 OTA 热更新**：App 启动后后台静默检测 `https://kb.033330.xyz` 的最新网页代码（也支持在设置中一键手动检测），原子校验下载全部 HTML/CSS/JS 后切换生效，**无需重新安装 APK 或重新侧载签名 IPA**，并支持一键回退到内置版本。
- **原生安全区与沉浸式适配**：
  - Android：原生根容器避让状态栏、挖孔摄像头（适配一加 13 / Android 15）与底部手势条，支持横竖屏旋转。
  - iOS：原生 UIKit `safeAreaLayoutGuide` 避让灵动岛、刘海屏与底部横条，状态栏文字与背景随深浅色主题实时切换。
- **原生交互与文件能力**：
  - 智能返回：Android 系统返回手势 / iOS 左侧边缘右滑均依次执行「关闭弹窗 → 退出 HUD → 返回封面」。
  - 文件导出与恢复：接管 `.md` 复盘、`.json` 备份与 `.ics` 日历导出，Android 保存至 `Download/AETHER/` 并弹出分享面板，iOS 直接调起原生系统分享面板（存「文件」/ AirDrop / 微信 / 日历）；完整支持导入 JSON 备份恢复。
  - 系统通知与外链：桥接 `Notification` 到 Android 原生通知渠道 / iOS `UNUserNotificationCenter`；外链分别使用 Chrome Custom Tabs / `SFSafariViewController` 打开。

## 直接从 GitHub 下载安装包（双端统一发布页）

打开仓库的 **Releases** 页面，在同一个最新 Release 下即可直接下载双端安装包：

- **Android（`CJA-android-*.apk`）**：直接下载安装（Android 8.0+，如提示旧版 Debug 签名冲突先卸载旧版）。
- **iOS（`CJA-ios-*.ipa`）**：默认产出通用未签名 IPA（iOS 15.0+），可直接用 **巨魔商店（TrollStore）**、**AltStore / SideStore / Sideloadly**、**轻松签（ESign）** 或 **爱思助手** 安装。
- **手动触发双端发包**：进入 **Actions → Build & Release CJA (Android + iOS) → Run workflow**，一键拉取最新 `cjgcs/aether-hub` 并同时编译发布双端安装包到同一个 Release。
- 安装完成后，日常看板界面更新会通过双端内置 **Web OTA** 自动生效，无需反复重装或侧载。

## 同步网页端最新代码（双端同步）

```bash
./scripts/sync-web.sh
# 或从本地目录同步：
./scripts/sync-web.sh /path/to/local/aether-hub
```

## 可选：配置正式签名 Secrets

### Android 固定签名（便于覆盖升级不卸载）
在仓库 **Settings → Secrets and variables → Actions** 中配置：
- `KEYSTORE_BASE64`、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD`

### iOS Ad-Hoc 正式签名（如有 Apple 开发者 `.p12` 证书与描述文件）
在仓库 **Settings → Secrets and variables → Actions** 中配置：
- `IOS_CERT_P12_BASE64`（`.p12` 证书 Base64）
- `IOS_CERT_PASSWORD`（`.p12` 密码）
- `IOS_PROVISIONING_PROFILE_BASE64`（对应 `com.cjgcs.aetherhub` 的 `.mobileprovision` Base64）

配置后，`Build CJA iOS IPA` 会自动切换为产出已签名 `CJA-signed.ipa`。
