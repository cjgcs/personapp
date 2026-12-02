/* ==========================================================================
   AETHER HUB // Safe 1-Minute Lossless Merge Cloud Sync Engine
   - Polls cloud every 60s (1 minute) when tab is visible (avoids KV 60s propagation race)
   - NO premature 1.5s overwrite: local edits mark dirty + show sync reminder bar
   - Every upload executes Pull -> Lossless Merge -> Push (and server merges too!)
   - Pauses cleanly when tab is hidden; merges safely when returning to foreground
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var SYNC_CFG_KEY = 'aether_sync_cfg_v1';
  var POLL_INTERVAL_MS = 60000; // 1 minute

  var pollTimer = null;
  var inFlight = false;
  var isDirty = false;
  var pendingChanges = 0;
  var autoSyncEnabled = true;

  var statusListener = function () {};
  var remoteUpdateListener = function () {};
  var localStoreProvider = function () { return null; };

  var state = {
    status: 'local', // 'local' | 'syncing' | 'synced' | 'error'
    lastSyncAt: 0,
    lastError: '',
    polling: false,
    dirty: false,
    pendingChanges: 0
  };

  function isCloudCapable() {
    var proto = window.location && window.location.protocol;
    return proto === 'https:' || proto === 'http:';
  }

  function loadConfig() {
    try {
      var raw = localStorage.getItem(SYNC_CFG_KEY);
      if (!raw) return { enabled: false, passphrase: '', lastSyncAt: 0 };
      var parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed.enabled && parsed.passphrase),
        passphrase: String(parsed.passphrase || ''),
        lastSyncAt: Number(parsed.lastSyncAt) || 0
      };
    } catch (e) {
      return { enabled: false, passphrase: '', lastSyncAt: 0 };
    }
  }

  function saveConfig(cfg) {
    try { localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  function emitStatus() {
    state.dirty = isDirty;
    state.pendingChanges = pendingChanges;
    statusListener(Object.assign({}, state, { enabled: loadConfig().enabled }));
  }

  function setStatus(nextStatus, errMsg) {
    state.status = nextStatus;
    state.lastError = errMsg || '';
    emitStatus();
  }

  function clearConfig() {
    stopAutoSync();
    isDirty = false;
    pendingChanges = 0;
    saveConfig({ enabled: false, passphrase: '', lastSyncAt: 0 });
    setStatus('local', '');
  }

  function apiRequest(path, method, passphrase, bodyObj) {
    if (!isCloudCapable()) {
      return Promise.reject(new Error('当前为本地文件模式，在 https://kb.033330.xyz/ 在线打开后即可启用云同步'));
    }
    var opts = {
      method: method,
      headers: {
        'X-Aether-Passphrase': passphrase,
        'Accept': 'application/json'
      }
    };
    if (bodyObj !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(bodyObj);
    }
    return fetch(path, opts).then(function (res) {
      if (res.status === 404) {
        throw new Error('未检测到云端接口（本地预览属正常现象，部署到 Cloudflare Pages 后生效）');
      }
      return res.json().catch(function () {
        throw new Error('云端接口返回异常（HTTP ' + res.status + '）');
      }).then(function (json) {
        if (!res.ok || !json.ok) {
          throw new Error((json && json.message) || ('请求失败（HTTP ' + res.status + '）'));
        }
        return json;
      });
    });
  }

  function pull(passphraseOverride, sinceTs) {
    var cfg = loadConfig();
    var pass = passphraseOverride !== undefined ? passphraseOverride : cfg.passphrase;
    if (!pass || !isCloudCapable()) return Promise.resolve({ skipped: true });

    var query = (sinceTs && sinceTs > 0) ? ('?since=' + encodeURIComponent(String(sinceTs))) : '';
    var showSpinner = !sinceTs;
    if (showSpinner) setStatus('syncing', '');

    return apiRequest('/api/sync' + query, 'GET', pass).then(function (res) {
      var ts = res.updatedAt || cfg.lastSyncAt || Date.now();
      saveConfig({ enabled: true, passphrase: pass, lastSyncAt: ts });
      state.lastSyncAt = ts;
      setStatus('synced', '');
      return res;
    }).catch(function (err) {
      setStatus('error', err.message);
      throw err;
    });
  }

  // Safe Pull -> Lossless Merge -> Push (guarantees adding new tasks NEVER wipes cloud tasks!)
  function pushNow(storeObj, passphraseOverride) {
    var cfg = loadConfig();
    var pass = passphraseOverride !== undefined ? passphraseOverride : cfg.passphrase;
    if (!pass || !isCloudCapable()) return Promise.resolve({ skipped: true });

    var localSnapshot = storeObj || localStoreProvider();
    if (!localSnapshot) return Promise.resolve({ skipped: true });

    var changesBeforePush = pendingChanges;
    setStatus('syncing', '');

    // Step 1: Pull current cloud record first (silent) so we merge locally before writing
    return apiRequest('/api/sync', 'GET', pass).then(function (remoteRes) {
      var payloadToPush = localSnapshot;
      if (remoteRes && !remoteRes.empty && remoteRes.data && window.Aether.Storage && typeof window.Aether.Storage.mergeStores === 'function') {
        payloadToPush = window.Aether.Storage.mergeStores(localSnapshot, remoteRes.data);
      }
      // Step 2: PUT merged payload (server also runs lossless merge against KV!)
      return apiRequest('/api/sync', 'PUT', pass, { data: payloadToPush });
    }).then(function (res) {
      var ts = res.updatedAt || Date.now();
      saveConfig({ enabled: true, passphrase: pass, lastSyncAt: ts });
      state.lastSyncAt = ts;
      // Only clear dirty flag if user didn't make brand-new edits while this request was in flight
      if (pendingChanges <= changesBeforePush) {
        isDirty = false;
        pendingChanges = 0;
      }
      setStatus('synced', '');
      if (res && res.data) {
        remoteUpdateListener({ ok: true, empty: false, unchanged: false, updatedAt: ts, data: res.data, fromPushMerge: true });
      }
      return res;
    }).catch(function (err) {
      isDirty = true;
      setStatus('error', err.message);
      throw err;
    });
  }

  // Mark local changes as dirty (NO 1.5s auto-overwrite! Waits for user click or 1-minute merge cycle)
  function markDirty() {
    var cfg = loadConfig();
    if (!cfg.enabled || !cfg.passphrase || !isCloudCapable()) return;
    isDirty = true;
    pendingChanges += 1;
    emitStatus();
  }

  function runCycle(forceSync) {
    var cfg = loadConfig();
    if (!cfg.enabled || !cfg.passphrase || !isCloudCapable()) return Promise.resolve({ skipped: true });
    if (inFlight) return Promise.resolve({ busy: true });

    inFlight = true;

    // Priority 1: If local has unsynced edits and (manual click OR 1-min auto-sync enabled), Pull -> Merge -> Push
    if (isDirty && (forceSync || autoSyncEnabled)) {
      var latest = localStoreProvider();
      return pushNow(latest, cfg.passphrase)
        .catch(function () {})
        .finally(function () { inFlight = false; });
    }

    // Priority 2: Otherwise lightweight 1-minute check for remote updates (?since=lastSyncAt)
    return pull(cfg.passphrase, cfg.lastSyncAt || state.lastSyncAt || 0)
      .then(function (res) {
        if (res && !res.skipped && !res.empty && !res.unchanged && res.data) {
          remoteUpdateListener(res);
        }
      })
      .catch(function () {})
      .finally(function () { inFlight = false; });
  }

  function startAutoSync() {
    stopAutoSync();
    autoSyncEnabled = true;
    var cfg = loadConfig();
    if (!cfg.enabled || !cfg.passphrase || !isCloudCapable()) return;
    state.polling = true;
    pollTimer = setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      runCycle(false);
    }, POLL_INTERVAL_MS);
  }

  function stopAutoSync() {
    autoSyncEnabled = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    state.polling = false;
  }

  function sendReminderEmail(payload, passphraseOverride) {
    var cfg = loadConfig();
    var pass = passphraseOverride !== undefined ? passphraseOverride : cfg.passphrase;
    if (!pass) {
      return Promise.reject(new Error('请先在设置中连接云同步口令，再使用邮件提醒'));
    }
    return apiRequest('/api/notify-email', 'POST', pass, payload);
  }

  // Safely pull & merge when returning to foreground (does not wipe unsynced local edits!)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        var cfg = loadConfig();
        if (cfg.enabled && cfg.passphrase && isCloudCapable()) {
          runCycle(false);
        }
      }
    });
  }

  window.Aether.Sync = {
    POLL_INTERVAL_MS: POLL_INTERVAL_MS,
    isCloudCapable: isCloudCapable,
    loadConfig: loadConfig,
    clearConfig: clearConfig,
    pull: pull,
    pushNow: pushNow,
    markDirty: markDirty,
    schedulePush: markDirty, // backward-compatible alias
    syncNow: function () { return runCycle(true); },
    startAutoSync: startAutoSync,
    stopAutoSync: stopAutoSync,
    sendReminderEmail: sendReminderEmail,
    setLocalStoreProvider: function (fn) { localStoreProvider = fn || function () { return null; }; },
    getState: function () {
      return Object.assign({}, state, { enabled: loadConfig().enabled, dirty: isDirty, pendingChanges: pendingChanges });
    },
    onStatusChange: function (fn) { statusListener = fn || function () {}; },
    onRemoteUpdate: function (fn) { remoteUpdateListener = fn || function () {}; }
  };
})();
