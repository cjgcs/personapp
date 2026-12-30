/* ==========================================================================
   CJA iOS Native WKWebView Bridge
   Injected before app scripts so Notification, Blob export/share, theme sync,
   edge-swipe back navigation, and Web Bundle OTA settings work cleanly with
   zero modifications to upstream aether-hub source files.
   ========================================================================== */
(function () {
  'use strict';

  var handler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.cja;
  if (!handler) return;

  var initState = window.__CJA_IOS_INIT__ || {};
  var notifyPermission = initState.notificationPermission || 'default';

  function post(payload) {
    try {
      handler.postMessage(payload);
    } catch (e) {}
  }

  // 1. Unregister any legacy Service Workers so local OTA/bundled assets win
  if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
    navigator.serviceWorker.getRegistrations()
      .then(function (regs) {
        regs.forEach(function (reg) { reg.unregister().catch(function () {}); });
      })
      .catch(function () {});
  }

  // 2. Bridge window.Notification -> UNUserNotificationCenter
  var pendingPermResolvers = [];

  window.__aetherOnNotifyPermission = function (result) {
    notifyPermission = result === 'granted' ? 'granted' : (result === 'denied' ? 'denied' : 'default');
    while (pendingPermResolvers.length > 0) {
      var resolve = pendingPermResolvers.shift();
      try { resolve(notifyPermission); } catch (e) {}
    }
  };

  function IOSNotification(title, options) {
    options = options || {};
    this.title = String(title || 'CJA');
    this.body = String(options.body || '');
    this.tag = String(options.tag || '');
    this.onclick = null;
    this.onclose = null;
    post({
      action: 'showNotification',
      title: this.title,
      body: this.body,
      tag: this.tag
    });
  }

  IOSNotification.prototype.close = function () {};

  Object.defineProperty(IOSNotification, 'permission', {
    configurable: true,
    enumerable: true,
    get: function () {
      return notifyPermission;
    }
  });

  IOSNotification.requestPermission = function (cb) {
    var promise = new Promise(function (resolve) {
      if (notifyPermission === 'granted') {
        resolve('granted');
        return;
      }
      pendingPermResolvers.push(resolve);
      post({ action: 'requestNotificationPermission' });
    });
    if (typeof cb === 'function') {
      promise.then(cb);
    }
    return promise;
  };

  try {
    window.Notification = IOSNotification;
  } catch (e) {
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: IOSNotification
    });
  }

  // 2b. Bridge device GPS location to native iOS CoreLocation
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
          provider: String(payload.provider || 'ios-corelocation')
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
      var entry = { resolve: resolve, reject: reject, timer: null };
      entry.timer = setTimeout(function () {
        var idx = pendingLocationRequests.indexOf(entry);
        if (idx >= 0) pendingLocationRequests.splice(idx, 1);
        reject({ code: 'TIMEOUT', message: '手机定位超时，请检查定位开关后重试' });
      }, Number(opts.timeoutMs) || 13000);
      pendingLocationRequests.push(entry);
      post({
        action: 'requestDeviceLocation',
        forceFresh: Boolean(opts.forceFresh)
      });
    });
  };

  // 3. Intercept Blob downloads (.md / .json / .ics) -> iOS UIActivityViewController share sheet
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
      var mime = (blob && blob.type) || 'text/plain';
      var reader = new FileReader();
      reader.onload = function () {
        var content = typeof reader.result === 'string' ? reader.result : '';
        post({
          action: 'exportFile',
          filename: String(downloadName),
          content: content,
          mimeType: String(mime)
        });
      };
      reader.readAsText(blob, 'utf-8');
      return;
    }
    return origAnchorClick.apply(this, arguments);
  };

  // 4. Smart left-edge swipe back navigation handler
  window.__aetherHandleBack = function () {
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

    return 'none';
  };

  // 5. Theme sync to iOS status bar & root background
  function syncThemeToIOS() {
    var theme = document.documentElement.getAttribute('data-theme') || 'light';
    post({ action: 'themeChanged', theme: theme });
  }

  function injectIOSSettingsSection() {
    var settingsBody = document.querySelector('#settings-dialog .dialog-body');
    if (!settingsBody || document.getElementById('ios-client-settings')) return;

    var reqNotifyBtn = document.getElementById('btn-req-notify');
    if (reqNotifyBtn) {
      reqNotifyBtn.textContent = '🔔 授权 iOS 系统通知';
    }

    // Hide desktop keyboard shortcuts section on iPhone
    var sections = settingsBody.querySelectorAll('.cfg-section');
    sections.forEach(function (sec) {
      if (sec.querySelector('.shortcut-list')) {
        sec.classList.add('ios-only-hidden');
      }
    });

    var currentOrigin = initState.backendOrigin || 'https://kb.033330.xyz';
    var defaultOrigin = initState.defaultBackendOrigin || 'https://kb.033330.xyz';
    var versionLabel = 'v' + (initState.appVersion || '1.0.1');
    var otaStatus = initState.otaStatus || { isOtaActive: false, versionTag: '内置版', updatedAtText: '' };

    var otaBadgeText = otaStatus.isOtaActive
      ? ('热更版 ' + (otaStatus.versionTag || '') + (otaStatus.updatedAtText ? (' · ' + otaStatus.updatedAtText) : ''))
      : ('内置版 ' + (otaStatus.versionTag || ''));

    var sec = document.createElement('section');
    sec.className = 'cfg-section cfg-sync-section';
    sec.id = 'ios-client-settings';
    sec.innerHTML =
      '<h4>📱 客户端版本更新与 OTA 设置</h4>' +
      '<p class="cfg-desc">支持一键检测 GitHub 发布页最新 IPA 安装包（支持巨魔一键导入 / Safari 直接下载），同时保留网页界面免重装热更新。</p>' +
      '<div class="cfg-inline-actions" style="margin-top:8px">' +
      '  <button type="button" class="btn-primary btn-sm" id="btn-ios-check-release">🔍 检测 App 更新</button>' +
      '  <button type="button" class="btn-secondary btn-sm" id="btn-ios-check-ota">⚡ 网页内容热更新</button>' +
      '  <button type="button" class="btn-secondary btn-xs' + (otaStatus.isOtaActive ? '' : ' hidden') + '" id="btn-ios-rollback-ota">↩ 回退内置</button>' +
      '</div>' +
      '<div id="ios-release-box" class="ota-release-box hidden">' +
      '  <div class="ota-release-head">' +
      '    <strong id="ios-release-title">发现新版本</strong>' +
      '    <span id="ios-release-size" class="ota-release-size"></span>' +
      '  </div>' +
      '  <div id="ios-release-notes" class="ota-release-notes"></div>' +
      '  <div class="cfg-inline-actions" style="margin-top:8px">' +
      '    <button type="button" class="btn-primary btn-xs" id="btn-ios-download-release">⬇️ 下载最新 IPA</button>' +
      '    <button type="button" class="btn-secondary btn-xs" id="btn-ios-open-release">🌐 查看发布页</button>' +
      '  </div>' +
      '</div>' +
      '<div class="ios-backend-meta">' +
      '  <span class="ios-version-pill">CJA iOS ' + versionLabel + '</span>' +
      '  <span id="ios-ota-badge">' + otaBadgeText + '</span>' +
      '  <span id="ios-release-msg"></span>' +
      '  <span id="ios-ota-msg"></span>' +
      '</div>' +
      '<div class="cfg-sync-row" style="margin-top:10px">' +
      '  <input type="url" id="ios-backend-input" class="sync-pass-input" placeholder="' + defaultOrigin + '" autocomplete="off">' +
      '  <button type="button" class="btn-secondary btn-sm" id="btn-ios-save-origin">保存域名</button>' +
      '</div>' +
      '<div class="cfg-inline-actions" style="margin-top:6px">' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-ios-reset-origin">恢复默认域名</button>' +
      '  <button type="button" class="btn-secondary btn-xs" id="btn-ios-reload">重新加载</button>' +
      '</div>';

    var webUpdateSec = document.getElementById('web-app-update-section');
    if (webUpdateSec) webUpdateSec.classList.add('hidden');
    settingsBody.insertBefore(sec, settingsBody.firstChild);

    var originInput = document.getElementById('ios-backend-input');
    if (originInput) originInput.value = currentOrigin;

    var releaseBtn = document.getElementById('btn-ios-check-release');
    var releaseBox = document.getElementById('ios-release-box');
    var releaseTitle = document.getElementById('ios-release-title');
    var releaseSize = document.getElementById('ios-release-size');
    var releaseNotes = document.getElementById('ios-release-notes');
    var downloadRelBtn = document.getElementById('btn-ios-download-release');
    var openRelBtn = document.getElementById('btn-ios-open-release');
    var releaseMsgEl = document.getElementById('ios-release-msg');

    var otaBtn = document.getElementById('btn-ios-check-ota');
    var rollbackBtn = document.getElementById('btn-ios-rollback-ota');
    var otaMsgEl = document.getElementById('ios-ota-msg');
    var otaBadgeEl = document.getElementById('ios-ota-badge');

    function renderAppUpdatePayload(payload) {
      if (!payload || typeof payload !== 'object') return;
      var state = payload.state || 'idle';
      var message = payload.message || '';
      var rel = payload.release || null;

      if (releaseMsgEl) releaseMsgEl.textContent = message;
      if (releaseBtn) {
        releaseBtn.disabled = state === 'checking';
        releaseBtn.textContent = state === 'checking' ? '⏳ 检测中...' : '🔍 检测 App 更新';
      }

      if (rel && rel.hasUpdate && releaseBox) {
        releaseBox.classList.remove('hidden');
        if (releaseTitle) releaseTitle.textContent = '🎉 发现新版本 ' + (rel.tag || ('v' + rel.version));
        if (releaseSize) {
          releaseSize.textContent = rel.ipaSize > 0
            ? (rel.ipaSize / (1024 * 1024)).toFixed(1) + ' MB'
            : '';
        }
        if (releaseNotes) {
          var clean = String(rel.notes || '')
            .replace(/^#+\s*/gm, '')
            .replace(/\*\*/g, '')
            .trim()
            .slice(0, 260);
          releaseNotes.textContent = clean || '包含最新功能升级与体验优化，点击下方即可下载最新 IPA。';
        }
        if (downloadRelBtn) {
          downloadRelBtn.textContent = '⬇️ 下载最新 IPA (' + (rel.tag || '') + ')';
        }
        if (openRelBtn) {
          openRelBtn.dataset.url = rel.releaseUrl || 'https://github.com/cjgcs/personapp/releases/latest';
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
        post({ action: 'checkAppReleaseUpdate' });
      });
    }
    if (downloadRelBtn) {
      downloadRelBtn.addEventListener('click', function () {
        post({ action: 'downloadIosUpdate' });
      });
    }
    if (openRelBtn) {
      openRelBtn.addEventListener('click', function () {
        var u = openRelBtn.dataset.url || 'https://github.com/cjgcs/personapp/releases/latest';
        post({ action: 'openReleasePage', url: u });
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
        post({ action: 'checkWebOtaUpdate' });
      });
    }

    if (rollbackBtn) {
      rollbackBtn.addEventListener('click', function () {
        if (confirm('确定删除当前热更包并回退到 IPA 内置版本吗？本地待办与设置数据不会受影响。')) {
          post({ action: 'rollbackWebOta' });
        }
      });
    }

    var saveBtn = document.getElementById('btn-ios-save-origin');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var val = (originInput && originInput.value || '').trim();
        post({ action: 'setBackendOrigin', origin: val });
      });
    }

    var resetBtn = document.getElementById('btn-ios-reset-origin');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (originInput) originInput.value = defaultOrigin;
        post({ action: 'resetBackendOrigin' });
      });
    }

    var reloadBtn = document.getElementById('btn-ios-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        post({ action: 'reloadApp' });
      });
    }
  }

  var themeObserver = new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      if (mutations[i].attributeName === 'data-theme') {
        syncThemeToIOS();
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

  function bootIOSBridge() {
    syncThemeToIOS();
    injectIOSSettingsSection();
    var openSettingsBtn = document.getElementById('btn-open-settings');
    if (openSettingsBtn && !openSettingsBtn.__cjaBound) {
      openSettingsBtn.__cjaBound = true;
      openSettingsBtn.addEventListener('click', function () {
        injectIOSSettingsSection();
      });
    }
    post({ action: 'webReady' });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootIOSBridge);
  } else {
    bootIOSBridge();
  }
})();
