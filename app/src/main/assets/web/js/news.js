/* ==========================================================================
   AETHER // China Domestic Daily News Hub (20 Live Domestic Items)
   - Fetches 20 real-time Chinese domestic headlines from /api/cn-news
   - Full offline fallback with 20 curated Chinese domestic items & real URLs
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var CHANNELS = {
    all:      { label: '全部资讯', color: 'all' },
    politics: { label: '时政要闻', color: 'red' },
    finance:  { label: '商业财经', color: 'yellow' },
    tech:     { label: '科技数码', color: 'blue' },
    society:  { label: '社会民生', color: 'green' },
    life:     { label: '文化生活', color: 'purple' }
  };

  function normalizeChannel(ch) {
    if (CHANNELS[ch] && ch !== 'all') return ch;
    if (ch === 'world') return 'politics';
    if (ch === 'culture') return 'life';
    return 'politics';
  }

  var DEFAULT_NEWS = [
    {
      id: 'cn_def_1',
      channel: 'politics',
      title: '国务院办公厅印发新一轮营商环境优化与政务服务“高效办成一件事”清单',
      summary: '聚焦企业开办、跨省迁移、社保医保与高频便民事项，进一步压减办理时限与材料清单，提升全国一体化政务服务效能。',
      source: '中新网要闻',
      time: '08:05',
      url: 'https://www.chinanews.com.cn/gn/',
      bookmarked: false
    },
    {
      id: 'cn_def_2',
      channel: 'finance',
      title: '国内公募基金与宽基 ETF 资金保持稳健流入，A 股核心资产关注度回升',
      summary: '机构研报显示，宽基指数与红利低波品类成为个人长期配置主力，中长期耐心资本持续入市。',
      source: '澎湃新闻 · 财经',
      time: '08:20',
      url: 'https://www.thepaper.cn/channel_25951',
      bookmarked: false
    },
    {
      id: 'cn_def_3',
      channel: 'tech',
      title: '国产端侧大模型与鸿蒙/安卓跨设备协同能力迎来新一轮版本升级',
      summary: '国内主流终端厂商加速落地端侧语音总结、文档检索与隐私计算功能，显著降低日常办公与移动效率门槛。',
      source: 'IT之家',
      time: '08:35',
      url: 'https://www.ithome.com/',
      bookmarked: false
    },
    {
      id: 'cn_def_4',
      channel: 'society',
      title: '全国铁路优化重点方向运力投放，多条城际高铁加密早晚高峰班次',
      summary: '结合候补购票大数据动态加开临客，进一步便利京津冀、长三角、粤港澳及成渝城市群通勤与差旅出行。',
      source: '中新网社会',
      time: '08:50',
      url: 'https://www.chinanews.com.cn/sh/',
      bookmarked: false
    },
    {
      id: 'cn_def_5',
      channel: 'life',
      title: '多地博物馆与公共图书馆延长晚间开放时段，推出数字典藏预约服务',
      summary: '覆盖文物特展、非遗手作体验与静音自习空间，为都市职场人提供下班后的高质量文化休闲选择。',
      source: '中新网文化',
      time: '09:05',
      url: 'https://www.chinanews.com.cn/cul/',
      bookmarked: false
    },
    {
      id: 'cn_def_6',
      channel: 'politics',
      title: '国家发改委部署新一轮设备更新与消费品以旧换新政策衔接安排',
      summary: '延续家电、数码产品与新能源汽车置换补贴便利化流程，鼓励线上线下直补直达个人消费者。',
      source: '中新网要闻',
      time: '09:20',
      url: 'https://www.chinanews.com.cn/gn/',
      bookmarked: false
    },
    {
      id: 'cn_def_7',
      channel: 'finance',
      title: '央行维护银行体系流动性合理充裕，个人房贷与消费信贷利率保持低位运行',
      summary: '金融机构持续优化首套及改善型住房信贷服务，支持实体经济与居民合理消费需求平稳释放。',
      source: '中新网财经',
      time: '09:35',
      url: 'https://www.chinanews.com.cn/cj/',
      bookmarked: false
    },
    {
      id: 'cn_def_8',
      channel: 'tech',
      title: '国内具身智能与工业机器人加速出海东南亚及欧洲制造业场景',
      summary: '凭借完整供应链与高性价比优势，国产协作机器人与巡检机器人在海外仓储、汽车与电子产线订单快速增长。',
      source: '36氪',
      time: '09:50',
      url: 'https://36kr.com/',
      bookmarked: false
    },
    {
      id: 'cn_def_9',
      channel: 'society',
      title: '医保个人账户家庭共济范围进一步扩大，支持跨省近亲属就医购药结算',
      summary: '参保人可通过国家医保服务平台在线绑定共济关系，提升家庭医疗资金使用效率。',
      source: '澎湃新闻',
      time: '10:05',
      url: 'https://www.thepaper.cn/',
      bookmarked: false
    },
    {
      id: 'cn_def_10',
      channel: 'life',
      title: '个人数字工具与本地化知识管理趋势观察：轻量化工作台成主流',
      summary: '越来越多用户偏好无广告、跨端同步、支持 Markdown 导出的个人效率面板，减少信息过载与切换损耗。',
      source: '少数派',
      time: '10:20',
      url: 'https://sspai.com/',
      bookmarked: false
    },
    {
      id: 'cn_def_11',
      channel: 'politics',
      title: '工信部推动 5G-A 与万兆光网在重点工业园区和商业核心区规模部署',
      summary: '面向低空经济、智能网联汽车与超高清视频等新场景，夯实新型数字基础设施底座。',
      source: '中新网要闻',
      time: '10:35',
      url: 'https://www.chinanews.com.cn/gn/',
      bookmarked: false
    },
    {
      id: 'cn_def_12',
      channel: 'finance',
      title: '国内跨境电商与外贸新业态保持韧性，海外仓数字化履约提速',
      summary: '海关总署配套推出跨境贸易便利化举措，缩短中小出海企业通关与退税周期。',
      source: '中新网财经',
      time: '10:50',
      url: 'https://www.chinanews.com.cn/cj/',
      bookmarked: false
    },
    {
      id: 'cn_def_13',
      channel: 'tech',
      title: '国内新能源超充网络覆盖再提速，高速服务区快充桩密度显著提升',
      summary: '800V 高压平台与液冷超充技术逐步普及，城际长途自驾补能时间缩短至 15 分钟区间。',
      source: 'IT之家',
      time: '11:05',
      url: 'https://www.ithome.com/',
      bookmarked: false
    },
    {
      id: 'cn_def_14',
      channel: 'society',
      title: '气象部门发布新一轮冷空气降温与雨雪出行提示，多地启动供暖保障巡检',
      summary: '北方与中东部地区昼夜温差加大，提醒市民关注实时气温变化，合理增减衣物并注意道路湿滑。',
      source: '中新网社会',
      time: '11:20',
      url: 'https://www.chinanews.com.cn/sh/',
      bookmarked: false
    },
    {
      id: 'cn_def_15',
      channel: 'life',
      title: '城市慢跑与轻户外运动热度攀升，多地体育公园完善夜间照明步道',
      summary: '结合智能手环心率监测与科学拉伸，每周三次中等强度有氧运动对缓解职场疲劳效果显著。',
      source: '中新网文化',
      time: '11:35',
      url: 'https://www.chinanews.com.cn/cul/',
      bookmarked: false
    },
    {
      id: 'cn_def_16',
      channel: 'politics',
      title: '市场监管总局加强平台算法透明与消费者权益保护专项治理',
      summary: '重点规范大数据杀熟、自动续费提醒与生鲜外卖明码标价，营造公平放心的网络消费环境。',
      source: '澎湃新闻',
      time: '11:50',
      url: 'https://www.thepaper.cn/',
      bookmarked: false
    },
    {
      id: 'cn_def_17',
      channel: 'finance',
      title: '国内黄金消费与积存金配置热度分化，理性定投成为理财机构共识',
      summary: '业内人士建议普通投资者避免高位情绪化追涨，结合家庭现金流做好多元化资产配置。',
      source: '中新网财经',
      time: '12:05',
      url: 'https://www.chinanews.com.cn/cj/',
      bookmarked: false
    },
    {
      id: 'cn_def_18',
      channel: 'tech',
      title: '国产开源芯片生态与 RISC-V 开发者社区发布新一代开发板与工具链',
      summary: '高校实验室与硬件极客可低成本开展嵌入式与边缘 AI 推理原型验证，加速软硬件自主创新。',
      source: '36氪',
      time: '12:20',
      url: 'https://36kr.com/',
      bookmarked: false
    },
    {
      id: 'cn_def_19',
      channel: 'society',
      title: '多地推出青年人才驿站与租房提取公积金按月直付新政',
      summary: '应届毕业生及跨城求职者可享受短期免费住宿与租房流程线上化服务，降低安居成本。',
      source: '中新网社会',
      time: '12:35',
      url: 'https://www.chinanews.com.cn/sh/',
      bookmarked: false
    },
    {
      id: 'cn_def_20',
      channel: 'life',
      title: '冬季饮食与作息调养建议：保持规律饮水与日间自然光照节律',
      summary: '营养与睡眠研究指出，上午补充温水、午后适度远眺并减少睡前蓝光刺激，有助于稳定日间专注力。',
      source: '少数派',
      time: '12:50',
      url: 'https://sspai.com/',
      bookmarked: false
    }
  ];

  function createDefaultNews() {
    return DEFAULT_NEWS.map(function (n) { return Object.assign({}, n); });
  }

  function isHttpOrigin() {
    return window.location && (window.location.protocol === 'https:' || window.location.protocol === 'http:');
  }

  function getFallbackBackendOrigin() {
    try {
      if (window.__CJA_IOS_INIT__ && window.__CJA_IOS_INIT__.backendOrigin) {
        return String(window.__CJA_IOS_INIT__.backendOrigin).replace(/\/+$/, '');
      }
      if (window.AetherAndroid && typeof window.AetherAndroid.getBackendOrigin === 'function') {
        var o = window.AetherAndroid.getBackendOrigin();
        if (o) return String(o).replace(/\/+$/, '');
      }
    } catch (e) {}
    return 'https://kb.033330.xyz';
  }

  function fetchJsonWithTimeout(url, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 12000) : null;
    return fetch(url, {
      headers: { 'Accept': 'application/json' },
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  // Fetch 20 real-time China domestic news items via Cloudflare Pages Edge /api/cn-news
  // Automatically falls back to direct HTTPS origin if local loopback port was suspended (iOS) or transient error occurs.
  function fetchDomesticNews(options) {
    var forceFresh = Boolean(options && options.fresh);
    var qs = forceFresh ? ('?fresh=1&_t=' + Date.now()) : '';
    var candidates = [];
    var fallbackOrigin = getFallbackBackendOrigin();
    if (isHttpOrigin()) {
      candidates.push('/api/cn-news' + qs);
    }
    var directUrl = fallbackOrigin + '/api/cn-news' + qs;
    if (!isHttpOrigin() || (window.location && window.location.origin !== fallbackOrigin)) {
      candidates.push(directUrl);
    } else {
      // Same origin retry once for transient mobile radio hiccups
      candidates.push('/api/cn-news' + (qs ? (qs + '&r=1') : '?r=1'));
    }

    var idx = 0;
    function attempt() {
      return fetchJsonWithTimeout(candidates[idx], 14000).then(function (data) {
        if (!data || !data.ok || !Array.isArray(data.items) || !data.items.length) {
          throw new Error('EMPTY_FEED');
        }
        var items = data.items.map(function (item) {
          return Object.assign({}, item, {
            channel: normalizeChannel(item.channel)
          });
        });
        return {
          items: items,
          sources: Array.isArray(data.sources) ? data.sources : [],
          updatedAt: data.updatedAt || Date.now()
        };
      }).catch(function (err) {
        idx += 1;
        if (idx < candidates.length) {
          return attempt();
        }
        throw err;
      });
    }

    return attempt();
  }

  window.Aether.News = {
    CHANNELS: CHANNELS,
    DISPLAY_LIMIT: 20,
    normalizeChannel: normalizeChannel,
    createDefaultNews: createDefaultNews,
    fetchDomesticNews: fetchDomesticNews,
    // Keep legacy alias for backward compatibility
    fetchLiveTechNews: function () {
      return fetchDomesticNews().then(function (res) { return res.items; });
    }
  };
})();
