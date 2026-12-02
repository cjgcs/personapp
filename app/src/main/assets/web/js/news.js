/* ==========================================================================
   AETHER // Multi-Channel Daily News Hub (Google 5-Color Channels)
   Keyless live fetch (Hacker News / Wikipedia) + rich curated offline Chinese feed.
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var CHANNELS = {
    all:     { label: '全部资讯', color: 'all' },
    tech:    { label: '科技前沿', color: 'blue' },
    world:   { label: '时事事件', color: 'red' },
    culture: { label: '人文艺术', color: 'purple' },
    finance: { label: '商业财经', color: 'yellow' },
    life:    { label: '生活科学', color: 'green' }
  };

  var DEFAULT_NEWS = [
    {
      id: 'nw_1',
      channel: 'tech',
      title: '端侧本地智能体架构加速演进：隐私优先与零云端延迟成新趋势',
      summary: '越来越多个人生产力工具开始回归纯本地存储与端侧计算，结合轻量化推理与即时同步能力，兼顾数据主权与响应速度。',
      source: '前沿科技观察',
      time: '08:15',
      url: '',
      bookmarked: true
    },
    {
      id: 'nw_2',
      channel: 'tech',
      title: '新一代硅光互连与低功耗芯片封装技术通过大规模集群验证',
      summary: '研究团队展示光电共封装新方案，在同等算力吞吐下将数据中心互连能耗降低 35%，为绿色计算铺路。',
      source: '芯片与架构周刊',
      time: '09:05',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_3',
      channel: 'world',
      title: '亚太与欧洲多国深化清洁能源与跨境储能电网标准协同',
      summary: '国际能源论坛发布联合行动清单，重点推进固态储能安全规范、绿电溯源认证与极端气候应急电力调度。',
      source: '环球时事简报',
      time: '09:40',
      url: '',
      bookmarked: true
    },
    {
      id: 'nw_4',
      channel: 'world',
      title: '低轨卫星直连手机频谱规范进入全球多国商用试点阶段',
      summary: '多个区域电信联盟完成跨海及偏远山地通信测试，应急求救与轻量化数据消息服务将率先普及。',
      source: '国际观察',
      time: '10:25',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_5',
      channel: 'culture',
      title: '全球 120 座博物馆联合推出“开放数字人文典藏”计划',
      summary: '涵盖古籍善本、建筑测绘与非遗音像的高清三维数字档案面向公众免费开放，支持离线学术与艺术研习。',
      source: '人文与博物',
      time: '10:50',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_6',
      channel: 'culture',
      title: '“慢阅读”与纸质书店复兴：城市公共空间重新定义深度专注',
      summary: '多地独立书店与社区图书馆推出无手机静音阅读时段，结合主题沙龙与手写笔记工作坊，受到年轻职场人青睐。',
      source: '思想与文化',
      time: '11:20',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_7',
      channel: 'finance',
      title: '全球中小企业数字化效率工具支出持续增长，自动化复盘成焦点',
      summary: '最新行业调研显示，精简工作流、减少上下文切换与沉淀可复用知识库，对团队产出的边际提升最为显著。',
      source: '商业财经内参',
      time: '11:45',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_8',
      channel: 'finance',
      title: '跨境即时结算与绿色供应链金融迎来新一轮基础设施升级',
      summary: '多国央行与清算机构发布互操作技术路线图，中小外贸企业结算周期有望从数日压缩至分钟级。',
      source: '全球金融评论',
      time: '12:10',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_9',
      channel: 'life',
      title: '神经科学新发现：25 分钟高专注配 5 分钟离线走动最利于记忆巩固',
      summary: '实验表明，短休期间远离信息流屏幕、进行轻度远眺或拉伸，可使下一阶段工作记忆保持率提升近 24%。',
      source: '科学生活志',
      time: '12:30',
      url: '',
      bookmarked: false
    },
    {
      id: 'nw_10',
      channel: 'life',
      title: '秋冬室内光照节律指南：如何通过自然光与色温调节提升日间精力',
      summary: '晨间接受 15 分钟自然日光、日间采用高显色柔和白昼界面、晚间切换暗夜模式，有助于稳定昼夜节律与睡眠质量。',
      source: '健康与效率',
      time: '12:50',
      url: '',
      bookmarked: false
    }
  ];

  function createDefaultNews() {
    return DEFAULT_NEWS.map(function (n) { return Object.assign({}, n); });
  }

  // Keyless CORS-friendly live fetch from Hacker News Top Stories (Tech)
  function fetchLiveTechNews() {
    var topUrl = 'https://hacker-news.firebaseio.com/v0/topstories.json';
    return fetch(topUrl)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (ids) {
        var topIds = (Array.isArray(ids) ? ids : []).slice(0, 6);
        return Promise.all(topIds.map(function (id) {
          return fetch('https://hacker-news.firebaseio.com/v0/item/' + id + '.json')
            .then(function (res) { return res.json(); })
            .catch(function () { return null; });
        }));
      })
      .then(function (stories) {
        var now = new Date();
        var hh = now.getHours() < 10 ? '0' + now.getHours() : String(now.getHours());
        var mm = now.getMinutes() < 10 ? '0' + now.getMinutes() : String(now.getMinutes());
        var valid = stories.filter(function (s) { return s && s.title; }).map(function (s) {
          return {
            id: 'hn_' + s.id,
            channel: 'tech',
            title: s.title,
            summary: '实时来自 Hacker News 热门榜（热度 ' + (s.score || 0) + ' · ' + (s.descendants || 0) + ' 条讨论），点击外链或加入今日待办深入阅读。',
            source: 'Hacker News 实时源',
            time: hh + ':' + mm,
            url: s.url || ('https://news.ycombinator.com/item?id=' + s.id),
            bookmarked: false,
            isLive: true
          };
        });
        if (!valid.length) throw new Error('empty');
        return valid;
      });
  }

  window.Aether.News = {
    CHANNELS: CHANNELS,
    createDefaultNews: createDefaultNews,
    fetchLiveTechNews: fetchLiveTechNews
  };
})();
