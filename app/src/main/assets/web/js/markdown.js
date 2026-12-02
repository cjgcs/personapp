/* ==========================================================================
   AETHER // Live Markdown Generator & Safe HTML Preview Renderer
   Supports Obsidian YAML Frontmatter + Optional Daily Briefing Appendix.
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function computeStats(dayData) {
    var tasks = dayData.tasks || [];
    var sessions = dayData.sessions || [];
    var totalTasks = tasks.length;
    var doneTasks = tasks.filter(function (t) { return t.done; }).length;
    var rate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    var focusMinutes = sessions.reduce(function (sum, s) { return sum + (Number(s.durationMin) || 0); }, 0);
    var pomodoros = sessions.length;
    return {
      totalTasks: totalTasks,
      doneTasks: doneTasks,
      rate: rate,
      focusMinutes: focusMinutes,
      pomodoros: pomodoros
    };
  }

  function normalizeOpts(optsOrBool) {
    if (typeof optsOrBool === 'boolean') {
      return { includeYaml: optsOrBool, includeBriefing: false };
    }
    return Object.assign({
      includeYaml: true,
      includeBriefing: false,
      almanac: null,
      habitsSummary: [],
      countdownsSummary: [],
      bookmarkedNews: [],
      bookmarkedEvents: []
    }, optsOrBool || {});
  }

  function generate(dateKey, dayData, optsOrBool) {
    var opts = normalizeOpts(optsOrBool);
    var Storage = window.Aether.Storage;
    var weekdayZh = Storage.getWeekdayZh(dateKey);
    var stats = computeStats(dayData);
    var ref = dayData.reflection || {};
    var habits = Array.isArray(opts.habitsSummary) ? opts.habitsSummary : [];
    var habitsDone = habits.filter(function (h) { return h.done; }).length;
    var countdowns = Array.isArray(opts.countdownsSummary) ? opts.countdownsSummary : [];

    var lines = [];

    if (opts.includeYaml) {
      lines.push('---');
      lines.push('date: ' + dateKey);
      if (opts.almanac) {
        lines.push('lunar: "' + opts.almanac.ganzhi.year + ' ' + opts.almanac.lunar.fullStr + '"');
      }
      lines.push('type: daily-log');
      lines.push('tags: [aether, daily-log, productivity]');
      lines.push('focus_minutes: ' + stats.focusMinutes);
      lines.push('pomodoros: ' + stats.pomodoros);
      lines.push('tasks_completed: ' + stats.doneTasks);
      lines.push('tasks_total: ' + stats.totalTasks);
      lines.push('completion_rate: ' + stats.rate + '%');
      lines.push('habits_done: ' + habitsDone + '/' + habits.length);
      lines.push('---');
      lines.push('');
    }

    lines.push('# ' + dateKey + ' 每日效率日志（' + weekdayZh + '）');
    lines.push('');
    lines.push('> 专注时长：' + stats.focusMinutes + ' 分钟（' + stats.pomodoros + ' 番茄）｜任务完成：' + stats.doneTasks + '/' + stats.totalTasks + '（' + stats.rate + '%）｜习惯打卡：' + habitsDone + '/' + habits.length);
    lines.push('');

    lines.push('## 今日任务清单');
    if (!dayData.tasks || dayData.tasks.length === 0) {
      lines.push('- *暂无任务记录*');
    } else {
      dayData.tasks.forEach(function (t) {
        var check = t.done ? 'x' : ' ';
        var timeMeta = t.dueTime ? (' `⏰ ' + t.dueTime + '`') : '';
        var pomoMeta = ' (' + (t.donePomos || 0) + '/' + (t.est || 1) + ' 🍅)';
        lines.push('- [' + check + '] `[' + (t.priority || 'P1') + ']`' + timeMeta + ' ' + t.title + pomoMeta);
      });
    }
    lines.push('');

    lines.push('## 每日习惯打卡');
    if (!habits.length) {
      lines.push('- *暂未设置习惯打卡项*');
    } else {
      habits.forEach(function (h) {
        var check = h.done ? 'x' : ' ';
        var progMeta = (h.target && h.target > 1) ? (' (' + (h.value || 0) + '/' + h.target + (h.unit || '') + ')') : '';
        var streakMeta = h.streak > 0 ? (' `🔥 连续 ' + h.streak + ' 天`') : '';
        lines.push('- [' + check + '] ' + (h.icon || '🎯') + ' ' + h.name + progMeta + streakMeta);
      });
    }
    lines.push('');

    if (countdowns.length) {
      lines.push('## 重要倒数日');
      countdowns.forEach(function (c) {
        var dayText = c.kind === 'today' ? '🎉 就是今天' : (c.kind === 'past' ? ('已过去 ' + c.days + ' 天') : ('还有 ' + c.days + ' 天'));
        lines.push('- ' + (c.icon || '⏳') + ' **' + c.title + '**：' + dayText + '（' + c.nextDate + ' · ' + c.repeatLabel + '）');
      });
      lines.push('');
    }

    lines.push('## 专注时间轴');
    if (!dayData.sessions || dayData.sessions.length === 0) {
      lines.push('- *今日暂未完成番茄钟记录*');
    } else {
      dayData.sessions.forEach(function (s, idx) {
        var idxStr = idx + 1 < 10 ? '0' + (idx + 1) : String(idx + 1);
        lines.push('- `#' + idxStr + '` `' + s.startTime + '–' + s.endTime + '` (' + s.durationMin + 'm) — ' + (s.taskTitle || '自由专注时段'));
      });
    }

    if (ref.notes && ref.notes.trim()) {
      lines.push('');
      lines.push('## 摘录与备注');
      lines.push(ref.notes.trim());
    }

    if (opts.includeBriefing) {
      lines.push('');
      lines.push('## 今日简报附注');
      if (opts.almanac) {
        lines.push('- **传统黄历**：' + opts.almanac.ganzhi.year + ' ' + opts.almanac.lunar.fullStr + '（' + opts.almanac.jianchu + '）｜宜：' + opts.almanac.yi.slice(0, 4).join('、') + '｜忌：' + opts.almanac.ji.slice(0, 3).join('、'));
      }
      var m = dayData.meals || {};
      var mealParts = [];
      if (m.breakfast && m.breakfast.name) mealParts.push('早：' + m.breakfast.name);
      if (m.lunch && m.lunch.name) mealParts.push('中：' + m.lunch.name);
      if (m.dinner && m.dinner.name) mealParts.push('晚：' + m.dinner.name);
      if (mealParts.length) {
        lines.push('- **今日三餐**：' + mealParts.join('｜'));
      }
      if (opts.bookmarkedEvents && opts.bookmarkedEvents.length) {
        lines.push('- **关注全球事件**：');
        opts.bookmarkedEvents.forEach(function (ev) {
          lines.push('  - `[' + ev.location + ']` ' + ev.title);
        });
      }
      if (opts.bookmarkedNews && opts.bookmarkedNews.length) {
        lines.push('- **收藏每日资讯**：');
        opts.bookmarkedNews.forEach(function (nw) {
          lines.push('  - `[' + nw.source + ']` ' + nw.title);
        });
      }
    }

    return lines.join('\n');
  }

  function renderPreviewHTML(dateKey, dayData, optsOrBool) {
    var opts = normalizeOpts(optsOrBool);
    var Storage = window.Aether.Storage;
    var weekdayZh = Storage.getWeekdayZh(dateKey);
    var stats = computeStats(dayData);
    var ref = dayData.reflection || {};
    var habits = Array.isArray(opts.habitsSummary) ? opts.habitsSummary : [];
    var habitsDone = habits.filter(function (h) { return h.done; }).length;
    var countdowns = Array.isArray(opts.countdownsSummary) ? opts.countdownsSummary : [];

    var parts = [];

    if (opts.includeYaml) {
      var yamlLines = [
        '---',
        'date: ' + dateKey
      ];
      if (opts.almanac) {
        yamlLines.push('lunar: "' + opts.almanac.ganzhi.year + ' ' + opts.almanac.lunar.fullStr + '"');
      }
      yamlLines.push(
        'type: daily-log',
        'tags: [aether, daily-log, productivity]',
        'focus_minutes: ' + stats.focusMinutes + '  # pomodoros: ' + stats.pomodoros,
        'tasks: ' + stats.doneTasks + '/' + stats.totalTasks + ' (' + stats.rate + '%)',
        'habits_done: ' + habitsDone + '/' + habits.length,
        '---'
      );
      parts.push('<div class="md-yaml">' + escapeHtml(yamlLines.join('\n')) + '</div>');
    }

    parts.push('<h1>' + escapeHtml(dateKey + ' 每日效率日志（' + weekdayZh + '）') + '</h1>');
    parts.push('<blockquote>专注时长：' + stats.focusMinutes + 'm（' + stats.pomodoros + ' 番茄）｜任务：' + stats.doneTasks + '/' + stats.totalTasks + '（' + stats.rate + '%）｜习惯打卡：' + habitsDone + '/' + habits.length + '</blockquote>');

    parts.push('<h2>今日任务清单</h2>');
    if (!dayData.tasks || dayData.tasks.length === 0) {
      parts.push('<p class="md-muted">暂无任务记录</p>');
    } else {
      parts.push('<ul>');
      dayData.tasks.forEach(function (t) {
        var chkClass = t.done ? 'md-chk done' : 'md-chk';
        var chkGlyph = t.done ? '[✓]' : '[ ]';
        var timeBadge = t.dueTime ? (' <code>⏰ ' + escapeHtml(t.dueTime) + '</code>') : '';
        parts.push('<li><span class="' + chkClass + '">' + chkGlyph + '</span><span><code>' + escapeHtml(t.priority || 'P1') + '</code>' + timeBadge + ' ' + escapeHtml(t.title) + ' <span class="md-muted">(' + escapeHtml((t.donePomos || 0) + '/' + (t.est || 1) + ' 🍅') + ')</span></span></li>');
      });
      parts.push('</ul>');
    }

    parts.push('<h2>每日习惯打卡</h2>');
    if (!habits.length) {
      parts.push('<p class="md-muted">暂未设置习惯打卡项</p>');
    } else {
      parts.push('<ul>');
      habits.forEach(function (h) {
        var chkClass = h.done ? 'md-chk done' : 'md-chk';
        var chkGlyph = h.done ? '[✓]' : '[ ]';
        var progTag = (h.target && h.target > 1) ? (' <span class="md-muted">(' + escapeHtml((h.value || 0) + '/' + h.target + (h.unit || '')) + ')</span>') : '';
        var streakTag = h.streak > 0 ? (' <code>🔥 ' + h.streak + '天</code>') : '';
        parts.push('<li><span class="' + chkClass + '">' + chkGlyph + '</span><span>' + escapeHtml((h.icon || '🎯') + ' ' + h.name) + progTag + streakTag + '</span></li>');
      });
      parts.push('</ul>');
    }

    if (countdowns.length) {
      parts.push('<h2>重要倒数日</h2><ul>');
      countdowns.forEach(function (c) {
        var dayText = c.kind === 'today' ? '🎉 就是今天' : (c.kind === 'past' ? ('已过去 ' + c.days + ' 天') : ('还有 ' + c.days + ' 天'));
        parts.push('<li><code>' + escapeHtml(c.repeatLabel) + '</code><span>' + escapeHtml((c.icon || '⏳') + ' ' + c.title + ' · ' + dayText) + ' <span class="md-muted">(' + escapeHtml(c.nextDate) + ')</span></span></li>');
      });
      parts.push('</ul>');
    }

    parts.push('<h2>专注时间轴</h2>');
    if (!dayData.sessions || dayData.sessions.length === 0) {
      parts.push('<p class="md-muted">今日暂未完成番茄钟记录</p>');
    } else {
      parts.push('<ul>');
      dayData.sessions.forEach(function (s, idx) {
        var idxStr = idx + 1 < 10 ? '0' + (idx + 1) : String(idx + 1);
        parts.push('<li><code>#' + idxStr + '</code><span><code>' + escapeHtml(s.startTime + '–' + s.endTime) + '</code> (' + escapeHtml(s.durationMin) + 'm) — ' + escapeHtml(s.taskTitle || '自由专注时段') + '</span></li>');
      });
      parts.push('</ul>');
    }

    if (ref.notes && ref.notes.trim()) {
      parts.push('<h2>摘录与备注</h2>');
      parts.push('<p>' + escapeHtml(ref.notes.trim()) + '</p>');
    }

    if (opts.includeBriefing) {
      parts.push('<h2>今日简报附注</h2><ul>');
      if (opts.almanac) {
        parts.push('<li><code>黄历</code><span>' + escapeHtml(opts.almanac.ganzhi.year + ' ' + opts.almanac.lunar.fullStr + ' · 宜：' + opts.almanac.yi.slice(0, 4).join('、') + ' · 忌：' + opts.almanac.ji.slice(0, 3).join('、')) + '</span></li>');
      }
      var pm = dayData.meals || {};
      var pmParts = [];
      if (pm.breakfast && pm.breakfast.name) pmParts.push('早：' + pm.breakfast.name);
      if (pm.lunch && pm.lunch.name) pmParts.push('中：' + pm.lunch.name);
      if (pm.dinner && pm.dinner.name) pmParts.push('晚：' + pm.dinner.name);
      if (pmParts.length) {
        parts.push('<li><code>三餐</code><span>' + escapeHtml(pmParts.join(' ｜ ')) + '</span></li>');
      }
      if (opts.bookmarkedEvents && opts.bookmarkedEvents.length) {
        opts.bookmarkedEvents.forEach(function (ev) {
          parts.push('<li><code>事件</code><span>' + escapeHtml('[' + ev.location + '] ' + ev.title) + '</span></li>');
        });
      }
      if (opts.bookmarkedNews && opts.bookmarkedNews.length) {
        opts.bookmarkedNews.forEach(function (nw) {
          parts.push('<li><code>资讯</code><span>' + escapeHtml(nw.title) + '</span></li>');
        });
      }
      parts.push('</ul>');
    }

    return parts.join('');
  }

  window.Aether.Markdown = {
    computeStats: computeStats,
    generate: generate,
    renderPreviewHTML: renderPreviewHTML,
    escapeHtml: escapeHtml
  };
})();
