# CJA · Android 客户端

基于 [`cjgcs/aether-hub`](https://github.com/cjgcs/aether-hub) 打造的原生 Kotlin 混合外壳安卓 App（桌面名称 **CJA**），完整保留 6 大看板模块（总览封面、效率工作台、全球重大事件、每日新闻、老黄历与历史、今天吃什么），并提供原生安卓体验增强。

## 核心特性

- **离线内置秒开 + 同源云同步**：前端静态资源打包在 APK 内（`app/src/main/assets/web/`），无网也可秒开完整使用；`/api/sync`、`/api/weather`、`/api/rates`、`/api/notify-email` 通过同源代理直连 `https://kb.033330.xyz`（无 CORS 问题），且支持在「设置 → 安卓客户端与热更新设置」中自定义后端域名。
- **网页前端免重装 OTA 热更新**：App 启动时后台静默检测 `https://kb.033330.xyz` 的最新网页代码（也支持在设置中一键手动检测），原子校验下载全部 HTML/CSS/JS 后切换生效，无需重新安装 APK，并支持一键回退到 APK 内置版本。
- **沉浸式与安全区适配**：Edge-to-Edge 状态栏与导航栏自动跟随看板深浅主题变色，自动避开挖孔屏/刘海屏与底部手势条，支持横竖屏自动旋转且旋转不丢失番茄钟状态。
- **智能返回手势**：按返回键依次关闭当前弹窗 → 退出全屏 HUD → 返回总览封面 → 双击退出 App。
- **原生文件导出与恢复**：自动接管 `.md` 复盘、`.json` 备份与 `.ics` 日历导出，保存至手机 `Download/AETHER/` 并弹出系统分享面板；完整支持通过系统文件选择器导入 JSON 备份。
- **安卓系统通知**：桥接浏览器 `Notification` API 到原生 Android 通知渠道（支持 Android 13+ 通知权限申请）。
- **外链优化**：新闻原文、维基词条等外部链接自动通过 Chrome Custom Tabs / 系统浏览器打开。

## 手机获取 APK（免配置 Android Studio）

1. 打开本仓库的 **Actions → Build CJA Android APK**，点击 **Run workflow**：
   - 勾选 **构建前自动从 cjgcs/aether-hub 拉取最新网页代码**（默认开启）
   - 勾选 **同时发布到 GitHub Releases**（默认开启）
2. 等待约 1–2 分钟构建完成后，直接在手机浏览器打开仓库的 **Releases** 页面下载 `.apk` 安装即可。

> 未配置签名秘钥时，Actions 会自动产出可直接安装的 Debug APK。

## 同步网页端最新代码

本地执行一键脚本即可从 `cjgcs/aether-hub` 拉取最新静态文件（不会覆盖任何安卓桥接代码）：

```bash
./scripts/sync-web.sh
```

也可以传入本地目录路径同步：

```bash
./scripts/sync-web.sh /path/to/local/aether-hub
```

## 本地编译（Gradle / Android Studio）

要求 JDK 17+ 与 Android SDK（API 35）：

```bash
./gradlew assembleDebug
# 输出路径：app/build/outputs/apk/debug/app-debug.apk
```

## 可选：配置固定 Release 签名（便于后续覆盖升级）

如果你想使用自己的正式签名以便长期无损覆盖升级：

1. 生成签名文件：
   ```bash
   keytool -genkeypair -v -keystore release.keystore -alias cja \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. 将 `release.keystore` 转成 Base64：
   ```bash
   base64 -w 0 release.keystore
   ```
3. 在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中添加以下 4 个 Secrets：
   - `KEYSTORE_BASE64`
   - `KEYSTORE_PASSWORD`
   - `KEY_ALIAS`
   - `KEY_PASSWORD`

配置后，GitHub Actions 会自动切换为构建正式签名版 `CJA-release.apk`。
