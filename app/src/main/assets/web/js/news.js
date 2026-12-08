/* ==========================================================================
   AETHER HUB // China Domestic Incident & Major News Module (20 Items)
   - Focuses on provincial casualties/accidents, disasters/alerts, major national
     & provincial events, legal bulletins, and key regional news.
   - Aggregates Official Media (CCTV, ChinaNews) + Third-Party Media (ThePaper,
     Sina Roll, Toutiao Hot) via /api/cn-news with offline 20-item fallback.
   ========================================================================== */
(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var CHANNELS = {
    incident: { label: '突发伤亡', color: 'red' },
    disaster: { label: '灾害预警', color: 'yellow' },
    major:    { label: '重大要闻', color: 'blue' },
    legal:    { label: '法治通报', color: 'purple' },
    regional: { label: '省域重点', color: 'green' }
  };

  var LEGACY_CHANNEL_MAP = {
    politics: 'major',
    society:  'incident',
    finance:  'regional',
    tech:     'regional',
    life:     'regional',
    world:    'major',
    culture:  'regional'
  };

  function normalizeChannel(ch) {
    if (ch && CHANNELS[ch]) return ch;
    return LEGACY_CHANNEL_MAP[ch] || 'regional';
  }

  // 20 curated offline fallback items across provincial incidents, disasters, legal & major events
  var DEFAULT_NEWS = [
    {
      id: 'cn_def_1', channel: 'incident', severity: 'high', province: '福建', mediaType: 'official',
      title: '最高检挂牌督办重大隧道火灾与安全生产责任事故案件',
      summary: '检察机关会同应急管理部门对涉人员伤亡的重大安全生产事故实行挂牌督办，彻查隐患排查与监管链条责任。',
      source: '央视新闻 · 法治', time: '今日 08:15',
      url: 'https://news.cctv.com/law/', bookmarked: false
    },
    {
      id: 'cn_def_2', channel: 'incident', severity: 'high', province: '四川', mediaType: 'official',
      title: '多地公安与应急部门通报公共场所安全突发事件处置进展',
      summary: '当地第一时间启动应急救援与医疗救治机制，伤员救治与案件侦办工作有序开展，警方呼吁不信谣不传谣。',
      source: '央视新闻 · 社会', time: '今日 08:30',
      url: 'https://news.cctv.com/society/', bookmarked: false
    },
    {
      id: 'cn_def_3', channel: 'incident', severity: 'high', province: '江西', mediaType: 'official',
      title: '应急管理部部署重点省份危化品与烟花爆竹企业安全隐患排查',
      summary: '针对近期局部地区爆燃与消防安全风险，应急部门派出督导组深入基层厂区开展拉网式隐患整治。',
      source: '中新网 · 社会', time: '今日 08:45',
      url: 'https://www.chinanews.com.cn/sh/', bookmarked: false
    },
    {
      id: 'cn_def_4', channel: 'disaster', severity: 'high', province: '甘肃', mediaType: 'official',
      title: '中国地震台网实时监测西部多省地质活动，应急救援力量保持值守',
      summary: '地震部门第一时间开展震情会商与余震研判，当地消防与应急队伍迅速核查房屋及道路受损情况。',
      source: '央视新闻 · 社会', time: '今日 09:00',
      url: 'https://news.cctv.com/society/', bookmarked: false
    },
    {
      id: 'cn_def_5', channel: 'disaster', severity: 'high', province: '新疆', mediaType: 'official',
      title: '西北地区发布地震与局地强降温双提示，交通电力部门加强巡检',
      summary: '震区通信供电总体正常，铁路和公路管养部门加密排查沿线桥隧边坡安全，确保物资通道畅通。',
      source: '中新网 · 国内', time: '今日 09:15',
      url: 'https://www.chinanews.com.cn/china/', bookmarked: false
    },
    {
      id: 'cn_def_6', channel: 'disaster', severity: 'medium', province: '河南', mediaType: 'official',
      title: '中央气象台发布寒潮与暴雪预警：华北黄淮等五省区局地有强降雪',
      summary: '受强冷空气南下影响，多地气温大幅跳水并伴随道路结冰风险，高速交警与市政除雪队伍全面备勤。',
      source: '央视新闻 · 社会', time: '今日 09:30',
      url: 'https://news.cctv.com/society/', bookmarked: false
    },
    {
      id: 'cn_def_7', channel: 'legal', severity: 'medium', province: '贵州', mediaType: 'official',
      title: '多省通报重点领域严重违纪违法案件审查调查与“双开”决定',
      summary: '纪检监察机关持续深化重点工程、政法及民生资金领域反腐治理，坚决查处群众身边不正之风。',
      source: '央视新闻 · 法治', time: '今日 09:45',
      url: 'https://news.cctv.com/law/', bookmarked: false
    },
    {
      id: 'cn_def_8', channel: 'legal', severity: 'medium', province: '全国', mediaType: 'official',
      title: '最高法发布安全生产与公共安全典型案例，明确责任主体法律底线',
      summary: '典型案例覆盖物业消防失职、施工违规作业与危化品非法运输等高频风险场景，强化司法警示震慑。',
      source: '中新网 · 法治', time: '今日 10:00',
      url: 'https://www.chinanews.com.cn/fz/', bookmarked: false
    },
    {
      id: 'cn_def_9', channel: 'major', severity: 'medium', province: '全国', mediaType: 'thirdparty',
      title: '中央重磅会议部署年度经济与安全重点任务，强调统筹发展与安全',
      summary: '会议明确加大宏观逆周期调节力度，同时要求严守安全生产、防灾减灾与金融风险底线。',
      source: '澎湃新闻 · 中国政库', time: '今日 10:15',
      url: 'https://www.thepaper.cn/', bookmarked: false
    },
    {
      id: 'cn_def_10', channel: 'major', severity: 'medium', province: '全国', mediaType: 'official',
      title: '国家铁路与跨省高速公路重点工程集中迎新节点，多条干线贯通',
      summary: '西部陆海新通道与中东部城际铁路加速推进，为区域人员往来与应急物资调运提供坚实运力支撑。',
      source: '央视新闻 · 国内', time: '今日 10:30',
      url: 'https://news.cctv.com/china/', bookmarked: false
    },
    {
      id: 'cn_def_11', channel: 'disaster', severity: 'medium', province: '吉林', mediaType: 'official',
      title: '东北多省启动供暖与电力保供寒潮应急响应，保障民生平稳过冬',
      summary: '各地热企提前升温运行，电网加强覆冰线路监测，交管部门发布恶劣天气出行安全提醒。',
      source: '中新网 · 社会', time: '今日 10:45',
      url: 'https://www.chinanews.com.cn/sh/', bookmarked: false
    },
    {
      id: 'cn_def_12', channel: 'legal', severity: 'medium', province: '辽宁', mediaType: 'thirdparty',
      title: '多地市场监管与公安联合开展消防产品及燃气器具专项排查整治',
      summary: '执法人员重点抽检老旧小区燃气管道、电动自行车集中充电棚及九小场所消防通道畅通情况。',
      source: '澎湃新闻 · 直击现场', time: '今日 11:00',
      url: 'https://www.thepaper.cn/', bookmarked: false
    },
    {
      id: 'cn_def_13', channel: 'major', severity: 'medium', province: '全国', mediaType: 'official',
      title: '海关总署发布最新外贸数据：前11个月我国货物贸易进出口稳步增长',
      summary: '机电产品、新能源装备及跨境电商出口保持韧性，港口集装箱吞吐量持续刷新阶段性纪录。',
      source: '央视新闻 · 国内', time: '今日 11:15',
      url: 'https://news.cctv.com/china/', bookmarked: false
    },
    {
      id: 'cn_def_14', channel: 'regional', severity: 'normal', province: '广东', mediaType: 'thirdparty',
      title: '粤港澳大湾区跨市轨道与低空应急救援演练同步推进',
      summary: '珠三角主要城市群完善跨区医疗急救与无人机巡检联动机制，提升超大城市公共安全响应效率。',
      source: '南方都市报', time: '今日 11:30',
      url: 'https://news.sina.com.cn/china/', bookmarked: false
    },
    {
      id: 'cn_def_15', channel: 'regional', severity: 'normal', province: '江苏', mediaType: 'thirdparty',
      title: '长三角多城升级高层建筑与工业园区智慧消防预警平台',
      summary: '通过物联网烟感、电气火灾监测与消防站一键联动，将初期火情发现与处置时间大幅压缩。',
      source: '澎湃新闻', time: '今日 11:45',
      url: 'https://www.thepaper.cn/', bookmarked: false
    },
    {
      id: 'cn_def_16', channel: 'regional', severity: 'normal', province: '浙江', mediaType: 'official',
      title: '浙江推进山区地质灾害隐患点“空天地”一体化动态监测',
      summary: '结合北斗位移监测与气象雷达预报，实现强降雨期间受威胁村落提前转移避险闭环管理。',
      source: '中新网 · 国内', time: '今日 12:00',
      url: 'https://www.chinanews.com.cn/china/', bookmarked: false
    },
    {
      id: 'cn_def_17', channel: 'regional', severity: 'normal', province: '湖北', mediaType: 'thirdparty',
      title: '长江中游航道枯水期通航安全保障升级，海事部门强化重点水域巡航',
      summary: '针对冬季大雾与水位变化，沿江海事加强渡口、桥区及危化品船舶动态监控。',
      source: '极目新闻', time: '今日 12:15',
      url: 'https://news.sina.com.cn/china/', bookmarked: false
    },
    {
      id: 'cn_def_18', channel: 'regional', severity: 'normal', province: '山东', mediaType: 'official',
      title: '沿海省份开展冬季海上大风防抗与渔船安全归港专项排查',
      summary: '海洋气象与渔政部门实时推送海况预警，严防大风浪条件下渔船冒险出海作业。',
      source: '中新网 · 社会', time: '今日 12:30',
      url: 'https://www.chinanews.com.cn/sh/', bookmarked: false
    },
    {
      id: 'cn_def_19', channel: 'regional', severity: 'normal', province: '北京', mediaType: 'thirdparty',
      title: '华北多地加强冬季呼吸道疾病分级诊疗与急诊绿色通道保障',
      summary: '各大医院增开夜间儿科与呼吸门诊，社区卫生服务中心同步开放疫苗接种与检验互认。',
      source: '新京报', time: '今日 12:45',
      url: 'https://news.sina.com.cn/china/', bookmarked: false
    },
    {
      id: 'cn_def_20', channel: 'regional', severity: 'normal', province: '上海', mediaType: 'thirdparty',
      title: '超大型城市轨交大客流与冬季冰雪天气应急预案全面演练',
      summary: '交通部门依托客流热力监测与备用接驳运力，保障早晚高峰及极端天气下市民安全顺畅通勤。',
      source: '澎湃新闻', time: '今日 13:00',
      url: 'https://www.thepaper.cn/', bookmarked: false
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
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs || 14000) : null;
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

  // Fetch 20 real-time China provincial incident & major event items via /api/cn-news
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
            channel: normalizeChannel(item.channel),
            severity: item.severity || 'normal',
            province: item.province || '全国',
            mediaType: item.mediaType || 'official'
          });
        });
        return {
          items: items,
          sources: Array.isArray(data.sources) ? data.sources : [],
          stats: data.stats || null,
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
    fetchLiveTechNews: function () {
      return fetchDomesticNews().then(function (res) { return res.items; });
    }
  };
})();
