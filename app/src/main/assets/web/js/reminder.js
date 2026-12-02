/* ==========================================================================
   AETHER HUB // Multi-Channel Task Reminder Scheduler & .ics Calendar Export
   Supports: In-Page Popup Alert, Browser System Notification, Repeating Chime,
             Cloudflare Resend Email, Snooze (+5m / +15m), and .ics Download.
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var scanInterval = null;
  var chimeRepeatTimer = null;
  var triggeredRuntimeKeys = {};

  function parseDueTimestamp(dateKey, timeStr) {
    if (!dateKey || !timeStr) return null;
    var dp = String(dateKey).split('-');
    var tp = String(timeStr).split(':');
    if (dp.length !== 3 || tp.length < 2) return null;
    var dt = new Date(Number(dp[0]), Number(dp[1]) - 1, Number(dp[2]), Number(tp[0]), Number(tp[1]), 0, 0);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  }

  function getTriggerTimestamp(task, fallbackDateKey) {
    if (!task || task.done) return null;
    if (task.snoozeUntil && Number(task.snoozeUntil) > 0) {
      return Number(task.snoozeUntil);
    }
    var dueDate = task.dueDate || fallbackDateKey;
    if (!task.dueTime) return null;
    var dueTs = parseDueTimestamp(dueDate, task.dueTime);
    if (!dueTs) return null;
    var leadMin = Number(task.leadMin) || 0;
    return dueTs - leadMin * 60000;
  }

  function hasAnyChannel(task) {
    var ch = task && task.channels;
    if (!ch || typeof ch !== 'object') return false;
    return Boolean(ch.popup || ch.notify || ch.sound || ch.email);
  }

  function requestNotificationPermission() {
    if (typeof Notification === 'undefined') return Promise.resolve('unsupported');
    if (Notification.permission === 'granted') return Promise.resolve('granted');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    return Notification.requestPermission().catch(function () { return 'denied'; });
  }

  function sendBrowserNotification(task, dateKey) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
    try {
      var body = (task.dueTime ? ('计划时间：' + (task.dueDate || dateKey) + ' ' + task.dueTime) : '') +
        (task.note ? ('\n' + task.note) : '');
      var n = new Notification('AETHER 待办提醒 · [' + (task.priority || 'P1') + '] ' + task.title, {
        body: body || '请及时处理该待办事项',
        icon: 'assets/icon.svg',
        tag: 'aether-task-' + task.id
      });
      n.onclick = function () {
        if (window.focus) window.focus();
        n.close();
      };
      return true;
    } catch (e) {
      return false;
    }
  }

  function startRepeatingChime() {
    stopRepeatingChime();
    var AudioEngine = window.Aether.Audio;
    if (!AudioEngine) return;
    AudioEngine.playChime('focusDone');
    var count = 0;
    chimeRepeatTimer = setInterval(function () {
      count += 1;
      if (count >= 4) {
        stopRepeatingChime();
        return;
      }
      AudioEngine.playChime('focusDone');
    }, 15000);
  }

  function stopRepeatingChime() {
    if (chimeRepeatTimer) {
      clearInterval(chimeRepeatTimer);
      chimeRepeatTimer = null;
    }
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  function formatIcsDateUTC(dateObj) {
    return dateObj.getUTCFullYear() +
      pad2(dateObj.getUTCMonth() + 1) +
      pad2(dateObj.getUTCDate()) + 'T' +
      pad2(dateObj.getUTCHours()) +
      pad2(dateObj.getUTCMinutes()) +
      pad2(dateObj.getUTCSeconds()) + 'Z';
  }

  function escapeIcsText(str) {
    return String(str || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  // Generate RFC 5545 .ics calendar event so iOS/Android/Windows system calendar rings even when browser is closed
  function buildIcs(task, fallbackDateKey) {
    var dateKey = task.dueDate || fallbackDateKey;
    var timeStr = task.dueTime || '09:00';
    var startTs = parseDueTimestamp(dateKey, timeStr) || Date.now();
    var startDt = new Date(startTs);
    var endDt = new Date(startTs + 30 * 60000);
    var nowDt = new Date();
    var leadMin = Math.max(0, Number(task.leadMin) || 0);

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AETHER HUB//Task Reminder//ZH',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + (task.id || 'task') + '@aether.hub',
      'DTSTAMP:' + formatIcsDateUTC(nowDt),
      'DTSTART:' + formatIcsDateUTC(startDt),
      'DTEND:' + formatIcsDateUTC(endDt),
      'SUMMARY:' + escapeIcsText('[' + (task.priority || 'P1') + '] ' + task.title),
      'DESCRIPTION:' + escapeIcsText(task.note || '来自 AETHER HUB 个人效率看板待办提醒'),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + escapeIcsText(task.title),
      'TRIGGER:-PT' + leadMin + 'M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.join('\r\n');
  }

  function startScheduler(options) {
    if (scanInterval) clearInterval(scanInterval);
    var getStore = options.getStore;
    var onFire = options.onFire;

    function scan() {
      var store = getStore();
      if (!store || !store.days) return;
      var now = Date.now();
      // Catch tasks due within the last 12 hours (so opening the tab slightly late still alerts once)
      var windowStart = now - 12 * 3600 * 1000;

      Object.keys(store.days).forEach(function (dateKey) {
        var day = store.days[dateKey];
        if (!day || !Array.isArray(day.tasks)) return;

        day.tasks.forEach(function (task) {
          if (!task || task.done || !hasAnyChannel(task)) return;
          var triggerTs = getTriggerTimestamp(task, dateKey);
          if (!triggerTs) return;
          if (triggerTs > now || triggerTs < windowStart) return;

          var fireKey = task.id + '@' + triggerTs;
          if (task.remindedKey === fireKey || triggeredRuntimeKeys[fireKey]) return;

          triggeredRuntimeKeys[fireKey] = true;
          task.remindedKey = fireKey;
          task.snoozeUntil = null;

          if (typeof onFire === 'function') {
            onFire(task, dateKey, triggerTs);
          }
        });
      });
    }

    scan();
    scanInterval = setInterval(scan, 1000);
  }

  function formatChannelsLabel(ch) {
    if (!ch) return '';
    var parts = [];
    if (ch.popup) parts.push('弹窗');
    if (ch.notify) parts.push('通知');
    if (ch.sound) parts.push('声音');
    if (ch.email) parts.push('邮件');
    return parts.join('/');
  }

  window.Aether.Reminder = {
    parseDueTimestamp: parseDueTimestamp,
    getTriggerTimestamp: getTriggerTimestamp,
    hasAnyChannel: hasAnyChannel,
    requestNotificationPermission: requestNotificationPermission,
    sendBrowserNotification: sendBrowserNotification,
    startRepeatingChime: startRepeatingChime,
    stopRepeatingChime: stopRepeatingChime,
    buildIcs: buildIcs,
    startScheduler: startScheduler,
    formatChannelsLabel: formatChannelsLabel
  };
})();
