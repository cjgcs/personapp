<!-- 本文件用于在每次发布时自动同步到 GitHub Release 页面顶部（仅当相对上一版本有更新时自动附带） -->

### 🛠️ 修复刷新新闻提示「接口/端口暂不可用」问题（全端修复）
- **修复 iOS 本地回环端口断连与大包重置问题**（`LocalHttpServer.swift`）：
  - 修复 App 切到后台恢复后 `NWListener` 端口挂起未重建导致 `127.0.0.1:18472` 不可用的问题，现在每次回到前台都会校验监听状态并在原端口自动恢复；
  - 将响应结束由立即 `cancel()`（TCP RST）改为 `.finalMessage` + 延迟释放（TCP FIN），彻底避免 10KB+ 新闻 JSON 传输被中途截断。
- **前端新增自动重试 + 直连 HTTPS 兜底**（`js/news.js`、`js/world.js`）：
  - 刷新国内 20 条新闻或全球新闻时，若本机回环代理或瞬时网络波动失败，自动无缝回退直连 `https://kb.033330.xyz/api/cn-news` 与 `/api/global-news` 并附带 12 秒超时控制。
- **Cloudflare 边缘接口提速与跨域加固**（`functions/api/cn-news.js`、`global-news.js`）：
  - 新增 `Access-Control-Allow-Origin: *` 与 `OPTIONS` 预检支持；
  - 上调国内上游源超时至 `7.5s` 并接入 Cloudflare 边缘 3 分钟缓存（`caches.default`），大幅提升刷新速度与成功率。

> **免重装提示**：如果你已经安装了 `v1.1.7`，既可直接打开 App → **设置 → 🔍 检测 App 更新** 一键 OTA 升级至 `v1.1.8`，也可点 **⚡ 网页内容热更新** 立即获取前端直连兜底修复。
