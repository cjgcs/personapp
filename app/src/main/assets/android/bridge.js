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
      '<h4>📱 安卓客户端与热更新设置（离线内置 + OTA）</h4>' +
      '<p class="cfg-desc">前端资源本地离线秒开，启动时自动静默检测并热更新最新网页界面；云同步、天气、汇率与邮件接口直连下方后端域名。</p>' +
      '<div class="cfg-sync-row">' +
      '  <input type="url" id="android-backend-input" class="sync-pass-input" placeholder="' + defaultOrigin + '" autocomplete="off">' +
      '  <button type="button" class="btn-primary btn-sm" id="btn-android-save-origin">保存并重载</button>' +
      '</div>' +
      '<div class="cfg-inline-actions" style="margin-top:8px">' +
      '  <button type="button" class="btn-primary btn-xs" id="btn-android-check-ota">🔄 检查网页热更新</button>' +
      '  <button type="button" class="btn-secondary btn-xs' + (otaStatus.isOtaActive ? '' : ' hidden') + '" id="btn-android-rollback-ota">↩ 回退内置版本</button>' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-android-reset-origin">恢复默认域名</button>' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-android-reload">重新加载</button>' +
      '</div>' +
      '<div class="android-backend-meta">' +
      '  <span class="android-version-pill">CJA Android ' + versionLabel + '</span>' +
      '  <span id="android-ota-badge">' + otaBadgeText + '</span>' +
      '  <span id="android-ota-msg"></span>' +
      '</div>';

    settingsBody.insertBefore(sec, settingsBody.firstChild);

    var originInput = document.getElementById('android-backend-input');
    if (originInput) originInput.value = currentOrigin;

    var otaBtn = document.getElementById('btn-android-check-ota');
    var rollbackBtn = document.getElementById('btn-android-rollback-ota');
    var otaMsgEl = document.getElementById('android-ota-msg');
    var otaBadgeEl = document.getElementById('android-ota-badge');

    window.__aetherOnOtaStatus = function (state, message, badgeText, isOtaActive) {
      if (otaMsgEl) otaMsgEl.textContent = message || '';
      if (badgeText && otaBadgeEl) otaBadgeEl.textContent = badgeText;
      if (rollbackBtn && typeof isOtaActive === 'boolean') {
        rollbackBtn.classList.toggle('hidden', !isOtaActive);
      }
      if (otaBtn) {
        otaBtn.disabled = state === 'checking';
        otaBtn.textContent = state === 'checking' ? '⏳ 检查更新中...' : '🔄 检查网页热更新';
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
