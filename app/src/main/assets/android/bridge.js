/* ==========================================================================
   AETHER HUB Android Native Bridge
   Injected before app scripts so native Notification, Blob export, theme sync,
   smart Back handling, and Android client settings work with zero changes to
   the upstream aether-hub source files.
   ========================================================================== */
(function () {
  'use strict';

  var nativeBridge = window.AetherAndroid;
  if (!nativeBridge) return;

  // 1. Ensure legacy Service Workers never hijack APK-bundled offline assets
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations()
      .then(function (regs) {
        regs.forEach(function (reg) { reg.unregister().catch(function () {}); });
      })
      .catch(function () {});
  }

  // 2. Edge-to-edge safe area insets pushed from Kotlin WindowInsetsListener
  window.__aetherSetSafeInsets = function (top, bottom, left, right) {
    var root = document.documentElement;
    if (!root) return;
    root.style.setProperty('--android-safe-top', (Number(top) || 0) + 'px');
    root.style.setProperty('--android-safe-bottom', (Number(bottom) || 0) + 'px');
    root.style.setProperty('--android-safe-left', (Number(left) || 0) + 'px');
    root.style.setProperty('--android-safe-right', (Number(right) || 0) + 'px');
  };

  // 3. Bridge window.Notification to real Android system notifications
  var pendingPermResolvers = [];

  window.__aetherOnNotifyPermission = function (result) {
    var status = result === 'granted' ? 'granted' : (result === 'denied' ? 'denied' : 'default');
    while (pendingPermResolvers.length > 0) {
      var resolve = pendingPermResolvers.shift();
      try { resolve(status); } catch (e) {}
    }
  };

  function AndroidNotification(title, options) {
    options = options || {};
    this.title = String(title || 'CJA');
    this.body = String(options.body || '');
    this.tag = String(options.tag || '');
    this.onclick = null;
    this.onclose = null;
    try {
      nativeBridge.showNotification(this.title, this.body, this.tag);
    } catch (e) {}
  }

  AndroidNotification.prototype.close = function () {};

  Object.defineProperty(AndroidNotification, 'permission', {
    configurable: true,
    enumerable: true,
    get: function () {
      try {
        return nativeBridge.getNotificationPermission() || 'default';
      } catch (e) {
        return 'default';
      }
    }
  });

  AndroidNotification.requestPermission = function (cb) {
    var promise = new Promise(function (resolve) {
      var current = AndroidNotification.permission;
      if (current === 'granted') {
        resolve('granted');
        return;
      }
      pendingPermResolvers.push(resolve);
      try {
        nativeBridge.requestNotificationPermission();
      } catch (e) {
        window.__aetherOnNotifyPermission('denied');
      }
    });
    if (typeof cb === 'function') {
      promise.then(cb);
    }
    return promise;
  };

  try {
    window.Notification = AndroidNotification;
  } catch (e) {
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: AndroidNotification
    });
  }

  // 3b. Bridge device GPS/network location to native Android LocationManager
  var pendingLocationRequests = [];

  window.__aetherOnDeviceLocation = function (result) {
    var payload = result;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (e) { payload = { ok: false, code: 'ERROR', message: '定位数据解析失败' }; }
    }
    var list = pendingLocationRequests.splice(0, pendingLocationRequests.length);
    list.forEach(function (entry) {
      if (entry.timer) clearTimeout(entry.timer);
      if (payload && payload.ok && Number.isFinite(Number(payload.lat)) && Number.isFinite(Number(payload.lon))) {
        entry.resolve({
          lat: Number(payload.lat),
          lon: Number(payload.lon),
          accuracy: Number(payload.accuracy) || 0,
          provider: String(payload.provider || 'android-gps')
        });
      } else {
        entry.reject({
          code: (payload && payload.code) || 'ERROR',
          message: (payload && payload.message) || '获取手机定位失败'
        });
      }
    });
  };

  window.__aetherGetDeviceLocation = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      if (typeof nativeBridge.requestDeviceLocation !== 'function') {
        reject({ code: 'UNAVAILABLE', message: '请先更新客户端以启用原生手机定位' });
        return;
      }
      var entry = { resolve: resolve, reject: reject, timer: null };
      entry.timer = setTimeout(function () {
        var idx = pendingLocationRequests.indexOf(entry);
        if (idx >= 0) pendingLocationRequests.splice(idx, 1);
        reject({ code: 'TIMEOUT', message: '手机定位超时，请检查定位开关后重试' });
      }, Number(opts.timeoutMs) || 13000);
      pendingLocationRequests.push(entry);
      try {
        nativeBridge.requestDeviceLocation(Boolean(opts.forceFresh));
      } catch (e) {
        clearTimeout(entry.timer);
        var idx = pendingLocationRequests.indexOf(entry);
        if (idx >= 0) pendingLocationRequests.splice(idx, 1);
        reject({ code: 'ERROR', message: '调用手机定位失败' });
      }
    });
  };

  // 4. Intercept Blob downloads (.md / .json / .ics) -> native Android save & share
  var blobRegistry = new Map();
  var origCreateObjectURL = URL.createObjectURL.bind(URL);
  var origRevokeObjectURL = URL.revokeObjectURL.bind(URL);

  URL.createObjectURL = function (obj) {
    var url = origCreateObjectURL(obj);
    if (obj instanceof Blob) {
      blobRegistry.set(url, obj);
    }
    return url;
  };

  URL.revokeObjectURL = function (url) {
    setTimeout(function () {
      blobRegistry.delete(url);
      origRevokeObjectURL(url);
    }, 3000);
  };

  var origAnchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var downloadName = this.getAttribute('download') || this.download;
    var href = this.getAttribute('href') || this.href || '';
    if (downloadName && href.indexOf('blob:') === 0 && blobRegistry.has(href)) {
      var blob = blobRegistry.get(href);
      var mime = (blob && blob.type) || 'application/octet-stream';
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var content = typeof reader.result === 'string' ? reader.result : '';
          nativeBridge.exportFile(String(downloadName), content, String(mime));
        } catch (e) {}
      };
      reader.readAsText(blob, 'utf-8');
      return;
    }
    return origAnchorClick.apply(this, arguments);
  };

  // 5. Smart Android Back button / predictive back gesture handler
  window.__aetherHandleBack = function () {
    // Priority 1: close any open <dialog>
    var openDialogs = document.querySelectorAll('dialog[open]');
    if (openDialogs.length > 0) {
      var topDialog = openDialogs[openDialogs.length - 1];
      var closeBtn = topDialog.querySelector('[id^="btn-close"], .dialog-close, button[aria-label*="关闭"]');
      if (closeBtn && typeof closeBtn.click === 'function') {
        closeBtn.click();
      } else if (typeof topDialog.close === 'function') {
        topDialog.close();
      }
      return 'handled';
    }

    // Priority 2: exit fullscreen Focus HUD overlay
    var hud = document.getElementById('hud-overlay');
    if (hud && !hud.classList.contains('hidden')) {
      var exitHudBtn = document.getElementById('btn-exit-hud');
      if (exitHudBtn) {
        exitHudBtn.click();
      } else {
        hud.classList.add('hidden');
      }
      return 'handled';
    }

    // Priority 3: navigate back to Grand Cover if currently on a secondary tab
    var activeTab = document.querySelector('.mob-tab.active, .nav-tab.active');
    var activeView = activeTab ? activeTab.getAttribute('data-view') : 'cover';
    if (activeView && activeView !== 'cover') {
      var coverBtn = document.querySelector('.mob-tab[data-view="cover"]')
        || document.querySelector('.nav-tab[data-view="cover"]')
        || document.getElementById('btn-back-cover');
      if (coverBtn && typeof coverBtn.click === 'function') {
        coverBtn.click();
        return 'handled';
      }
    }

    // Priority 4: let Kotlin perform double-tap-to-exit
    return 'exit';
  };

  // 6. Theme synchronization + Android Settings UI injection after DOM is ready
  function syncThemeToAndroid() {
    var theme = document.documentElement.getAttribute('data-theme') || 'light';
    try {
      nativeBridge.onThemeChanged(theme);
    } catch (e) {}
  }

  function injectAndroidSettingsSection() {
    var settingsBody = document.querySelector('#settings-dialog .dialog-body');
    if (!settingsBody || document.getElementById('android-client-settings')) return;

    // Update browser notification button label to reflect native Android notifications
    var reqNotifyBtn = document.getElementById('btn-req-notify');
    if (reqNotifyBtn) {
      reqNotifyBtn.textContent = '🔔 授权安卓系统通知';
    }

    // Hide desktop keyboard shortcuts section on Android phone
    var sections = settingsBody.querySelectorAll('.cfg-section');
    sections.forEach(function (sec) {
      if (sec.querySelector('.shortcut-list')) {
        sec.classList.add('android-only-hidden');
      }
    });

    var currentOrigin = '';
    var defaultOrigin = 'https://kb.033330.xyz';
    var versionLabel = 'v1.0.0';
    var otaStatus = { isOtaActive: false, versionTag: '内置版', updatedAtText: '' };
    try {
      currentOrigin = nativeBridge.getBackendOrigin() || defaultOrigin;
      defaultOrigin = nativeBridge.getDefaultBackendOrigin() || defaultOrigin;
      versionLabel = 'v' + (nativeBridge.getAppVersion() || '1.0.0');
      if (nativeBridge.getWebOtaStatusJson) {
        otaStatus = JSON.parse(nativeBridge.getWebOtaStatusJson() || '{}');
      }
    } catch (e) {}

    var otaBadgeText = otaStatus.isOtaActive
      ? ('热更版 ' + (otaStatus.versionTag || '') + (otaStatus.updatedAtText ? (' · ' + otaStatus.updatedAtText) : ''))
      : ('内置版 ' + (otaStatus.versionTag || ''));

    var sec = document.createElement('section');
    sec.className = 'cfg-section cfg-sync-section';
    sec.id = 'android-client-settings';
    sec.innerHTML =
      '<h4>📱 客户端版本更新与 OTA 设置</h4>' +
      '<p class="cfg-desc">支持一键检测 GitHub 发布页最新安装包并应用内直接下载更新（OTA），同时保留网页界面免重装热更新。</p>' +
      '<div class="cfg-inline-actions" style="margin-top:8px">' +
      '  <button type="button" class="btn-primary btn-sm" id="btn-android-check-release">🔍 检测 App 更新</button>' +
      '  <button type="button" class="btn-secondary btn-sm" id="btn-android-check-ota">⚡ 网页内容热更新</button>' +
      '  <button type="button" class="btn-secondary btn-xs' + (otaStatus.isOtaActive ? '' : ' hidden') + '" id="btn-android-rollback-ota">↩ 回退内置</button>' +
      '</div>' +
      '<div id="android-release-box" class="ota-release-box hidden">' +
      '  <div class="ota-release-head">' +
      '    <strong id="android-release-title">发现新版本</strong>' +
      '    <span id="android-release-size" class="ota-release-size"></span>' +
      '  </div>' +
      '  <div id="android-release-notes" class="ota-release-notes"></div>' +
      '  <div id="android-release-progress-wrap" class="ota-progress-wrap hidden">' +
      '    <div class="ota-progress-bar"><div id="android-release-progress-fill" class="ota-progress-fill" style="width:0%"></div></div>' +
      '    <span id="android-release-progress-text" class="ota-progress-text"></span>' +
      '  </div>' +
      '  <div class="cfg-inline-actions" style="margin-top:8px">' +
      '    <button type="button" class="btn-primary btn-xs" id="btn-android-install-release">⬇️ 立即下载并安装</button>' +
      '    <button type="button" class="btn-secondary btn-xs" id="btn-android-open-release">🌐 查看发布页</button>' +
      '  </div>' +
      '</div>' +
      '<div class="android-backend-meta">' +
      '  <span class="android-version-pill">CJA Android ' + versionLabel + '</span>' +
      '  <span id="android-ota-badge">' + otaBadgeText + '</span>' +
      '  <span id="android-release-msg"></span>' +
      '  <span id="android-ota-msg"></span>' +
      '</div>' +
      '<div class="cfg-sync-row" style="margin-top:10px">' +
      '  <input type="url" id="android-backend-input" class="sync-pass-input" placeholder="' + defaultOrigin + '" autocomplete="off">' +
      '  <button type="button" class="btn-secondary btn-sm" id="btn-android-save-origin">保存域名</button>' +
      '</div>' +
      '<div class="cfg-inline-actions" style="margin-top:6px">' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-android-reset-origin">恢复默认域名</button>' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-android-reload">重新加载</button>' +
      '</div>';

    var webUpdateSec = document.getElementById('web-app-update-section');
    if (webUpdateSec) webUpdateSec.classList.add('hidden');
    settingsBody.insertBefore(sec, settingsBody.firstChild);

    var originInput = document.getElementById('android-backend-input');
    if (originInput) originInput.value = currentOrigin;

    var releaseBtn = document.getElementById('btn-android-check-release');
    var releaseBox = document.getElementById('android-release-box');
    var releaseTitle = document.getElementById('android-release-title');
    var releaseSize = document.getElementById('android-release-size');
    var releaseNotes = document.getElementById('android-release-notes');
    var releaseProgWrap = document.getElementById('android-release-progress-wrap');
    var releaseProgFill = document.getElementById('android-release-progress-fill');
    var releaseProgText = document.getElementById('android-release-progress-text');
    var installBtn = document.getElementById('btn-android-install-release');
    var openRelBtn = document.getElementById('btn-android-open-release');
    var releaseMsgEl = document.getElementById('android-release-msg');

    var otaBtn = document.getElementById('btn-android-check-ota');
    var rollbackBtn = document.getElementById('btn-android-rollback-ota');
    var otaMsgEl = document.getElementById('android-ota-msg');
    var otaBadgeEl = document.getElementById('android-ota-badge');

    function renderAppUpdatePayload(payload) {
      if (!payload || typeof payload !== 'object') return;
      var state = payload.state || 'idle';
      var message = payload.message || '';
      var progress = typeof payload.progress === 'number' ? payload.progress : -1;
      var rel = payload.release || null;

      if (releaseMsgEl) releaseMsgEl.textContent = message;
      if (releaseBtn) {
        releaseBtn.disabled = (state === 'checking' || state === 'downloading');
        releaseBtn.textContent = state === 'checking'
          ? '⏳ 检测中...'
          : (state === 'downloading' ? '⏳ 下载更新中...' : '🔍 检测 App 更新');
      }

      if (rel && rel.hasUpdate && releaseBox) {
        releaseBox.classList.remove('hidden');
        if (releaseTitle) releaseTitle.textContent = '🎉 发现新版本 ' + (rel.tag || ('v' + rel.version));
        if (releaseSize) {
          releaseSize.textContent = rel.apkSize > 0
            ? (rel.apkSize / (1024 * 1024)).toFixed(1) + ' MB'
            : '';
        }
        if (releaseNotes) {
          var clean = String(rel.notes || '')
            .replace(/^#+\s*/gm, '')
            .replace(/\*\*/g, '')
            .trim()
            .slice(0, 260);
          releaseNotes.textContent = clean || '包含最新功能升级与体验优化，点击下方即可直接下载安装。';
        }
        if (openRelBtn) {
          openRelBtn.dataset.url = rel.releaseUrl || 'https://github.com/cjgcs/personapp/releases/latest';
        }
        if (installBtn) {
          installBtn.disabled = state === 'downloading';
          installBtn.textContent = state === 'downloading'
            ? ('⏳ 下载中 ' + (progress >= 0 ? (progress + '%') : '...'))
            : (state === 'ready' ? '📦 重新拉起安装' : '⬇️ 立即下载并安装 ' + (rel.tag || ''));
        }
        if (releaseProgWrap && releaseProgFill && releaseProgText) {
          var showProg = (state === 'downloading' || state === 'ready') && progress >= 0;
          releaseProgWrap.classList.toggle('hidden', !showProg);
          if (showProg) {
            releaseProgFill.style.width = Math.max(0, Math.min(100, progress)) + '%';
            releaseProgText.textContent = message;
          }
        }
      } else if (state === 'uptodate' && releaseBox) {
        releaseBox.classList.add('hidden');
      }
    }

    window.__aetherOnAppUpdateStatus = function (payload) {
      window.__cjaLatestAppUpdate = payload;
      renderAppUpdatePayload(payload);
    };
    if (window.__cjaLatestAppUpdate) {
      renderAppUpdatePayload(window.__cjaLatestAppUpdate);
    }

    if (releaseBtn) {
      releaseBtn.addEventListener('click', function () {
        try { nativeBridge.checkAppReleaseUpdate(); } catch (e) {}
      });
    }
    if (installBtn) {
      installBtn.addEventListener('click', function () {
        try { nativeBridge.downloadAndInstallAppUpdate(); } catch (e) {}
      });
    }
    if (openRelBtn) {
      openRelBtn.addEventListener('click', function () {
        var u = openRelBtn.dataset.url || 'https://github.com/cjgcs/personapp/releases/latest';
        try { nativeBridge.openExternalUrl(u); } catch (e) { window.open(u, '_blank'); }
      });
    }

    window.__aetherOnOtaStatus = function (state, message, badgeText, isOtaActive) {
      if (otaMsgEl) otaMsgEl.textContent = message || '';
      if (badgeText && otaBadgeEl) otaBadgeEl.textContent = badgeText;
      if (rollbackBtn && typeof isOtaActive === 'boolean') {
        rollbackBtn.classList.toggle('hidden', !isOtaActive);
      }
      if (otaBtn) {
        otaBtn.disabled = state === 'checking';
        otaBtn.textContent = state === 'checking' ? '⏳ 检查网页中...' : '⚡ 网页内容热更新';
      }
    };

    if (otaBtn) {
      otaBtn.addEventListener('click', function () {
        try { nativeBridge.checkWebOtaUpdate(); } catch (e) {}
      });
    }

    if (rollbackBtn) {
      rollbackBtn.addEventListener('click', function () {
        if (confirm('确定删除当前热更包并回退到 APK 内置版本吗？本地待办与设置数据不会受影响。')) {
          try { nativeBridge.rollbackWebOta(); } catch (e) {}
        }
      });
    }

    var saveBtn = document.getElementById('btn-android-save-origin');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var val = (originInput && originInput.value || '').trim();
        try {
          var ok = nativeBridge.setBackendOrigin(val);
          if (!ok) {
            alert('请输入合法的 http:// 或 https:// 域名地址');
          }
        } catch (e) {}
      });
    }

    var resetBtn = document.getElementById('btn-android-reset-origin');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (originInput) originInput.value = defaultOrigin;
        try { nativeBridge.resetBackendOrigin(); } catch (e) {}
      });
    }

    var reloadBtn = document.getElementById('btn-android-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        try { nativeBridge.reloadApp(); } catch (e) { window.location.reload(); }
      });
    }
  }

  // Observe theme attribute changes immediately
  var themeObserver = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      if (mutations[i].attributeName === 'data-theme') {
        syncThemeToAndroid();
        break;
      }
    }
  });
  if (document.documentElement) {
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  function bootAndroidBridge() {
    syncThemeToAndroid();
    injectAndroidSettingsSection();
    var openSettingsBtn = document.getElementById('btn-open-settings');
    if (openSettingsBtn && !openSettingsBtn.__cjaBound) {
      openSettingsBtn.__cjaBound = true;
      openSettingsBtn.addEventListener('click', function () {
        injectAndroidSettingsSection();
      });
    }
    try { nativeBridge.onWebReady(); } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAndroidBridge);
  } else {
    bootAndroidBridge();
  }
})();
