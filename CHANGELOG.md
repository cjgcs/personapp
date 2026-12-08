# CJA 更新日志（Changelog）

## v1.1.9 (2026-12-08)
- **彻底修复网页端与 App 端刷新新闻报错问题**：
  - 修复 `js/app.js` 中新闻刷新、收藏及手动收录回调误调 `renderCover()`（应为 `renderCoverView()`）导致抛出异常并误报「接口不可用」的根因。
  - 手动点击刷新新闻时强制附加 `?fresh=1` 绕过边缘缓存，展示「⏳ 刷新中...」与精确刷新时间；升级 `sw.js` 至 `v19`。

## v1.1.8 (2026-12-08)
- **修复刷新新闻提示「接口/端口暂不可用」问题**：
  - 修复 iOS `LocalHttpServer` 后台恢复时未检测 `NWListener.state == .ready` 导致 `127.0.0.1` 端口挂起及响应 `cancel()` 提前发送 TCP RST 截断新闻 JSON 的问题。
  - 为 `/api/cn-news` 与 `/api/global-news` 新增 CORS 跨域头、`OPTIONS` 预检、7.5s 上游超时与 Cloudflare 边缘 3 分钟缓存。
  - 前端 `js/news.js` 与 `js/world.js` 新增自动重试与直连 `https://kb.033330.xyz` HTTPS 兜底通道。

## v1.1.7 (2026-12-07)
- **设置页新增「🔍 检测 App 更新（一键 OTA 升级）」**：
  - 对接 Cloudflare 边缘加速 `/api/app-release`（免 GitHub API 限流 + 国内流式下载代理），实时检测 GitHub Releases 最新上传版本并展示中文更新说明。
  - **Android**：应用内带实时进度条下载最新 APK，校验后自动拉起系统安装器完成覆盖升级（自动引导「安装未知应用」授权）。
  - **iOS**：一键下载最新 IPA、打开 GitHub 发布页，支持已装 TrollStore 设备的巨魔一键导入。
  - 保留「⚡ 网页内容热更新」，并将双端版本号与 GitHub Release 标签 `v1.1.x` 严格 1:1 对齐。

## v1.1.6 (2026-12-07)
- **全新原生启动页 + 图标无缝穿梭过渡动效（Android & iOS 双端）**：
  - 深空黑曜底色 `#02050A` + 居中 `160dp/160pt`「赛博极光星核」徽章，分别通过 Android 12+ `SplashScreen` API 与 iOS `LaunchScreen.storyboard` 像素级衔接原生 `SplashOverlayView`，彻底消除启动闪白与跳变。
  - 新增谷歌四色极光晕环唤醒、宽字距 `C J A · AETHER HUB` 品牌浮现以及就绪后的星核旋放穿透（Portal Warp）过渡动画，丝滑衔接进入主工作台。

## v1.1.5 (2026-12-07)
- **全新「赛博极光星核」图标全端上线**：黑曜暗夜底色 + 谷歌四色霓虹莫比乌斯星环 + 中心能量奇点，纯几何图腾设计。
- **Android 图标适配**：生成 `mdpi`～`xxxhdpi` 全套高精度自适应前景与圆/方备用图标，深空黑曜底色 `#02050A`，并更新配套状态栏/Material You 单色图标。
- **iOS 图标适配**：替换为 `1024×1024` 无透明通道 RGB 应用图标。
- **网页端同步换标**：`kb.033330.xyz` 同步替换 Favicon、Apple Touch Icon 与 PWA 图标（`aether-hub@298f282`）。

## v1.1.4 (2026-12-07)
- **每日新闻升级为中国国内每日新闻（20 条）**：实时聚合澎湃新闻、中新网（要闻/财经/社会/文化）、36氪、IT之家、少数派 7+ 国内真实源，按时政要闻/商业财经/科技数码/社会民生/文化生活 5 大频道展示；点击任意新闻卡片弹出详情窗并展示可点击跳转的原网站完整链接。
- **全球重大事件升级为全球新闻 + 应对与关注建议**：保留 3D 地球 / 2D 平面地图，自动拉取中新网国际、FT中文网、BBC中文等实时中文全球新闻并地理落点；每条新闻提供针对性「💡 应对与关注建议」及可点击原文链接（支持可选 Cloudflare 环境变量 `AI_API_KEY` 接入大模型润色建议）。
- **同步网页端资源**（`aether-hub@a759f54`，支持已安装 App 内 Web OTA 热更新）。

## v1.1.3 (2026-12-03)
- **修复 iOS 实机启动黑屏问题**（iPhone 15 / iOS 27.2.1）：移除 XcodeGen `project.yml` 中导致 `Info.plist` 被清空覆盖的 `info:` 配置，在 CI 构建阶段新增 `PlistBuddy` 关键字段强校验，并加固 `LocalHttpServer` 与 `WebViewController` 异常恢复逻辑。

## v1.1.2 (2026-12-03)
- **统一双端发布页**：将 Android APK 与 iOS IPA 合并发布至同一个 GitHub Latest Release，方便一站式下载。
- **恢复并置顶 Android 网页 OTA 热更新**：修复 WebView 缓存问题，将「🔄 检查网页热更新（Web OTA）」卡片置顶至设置页顶部。
- **新增原生 iOS 客户端**：基于 Swift / UIKit + 本地回环反代服务器，支持灵动岛安全区避让与全套原生桥接。
- **修复一加 13 / Android 15 顶部菜单与前置挖孔摄像头重叠问题**：改用 `WindowInsetsCompat` 原生安全区避让。
