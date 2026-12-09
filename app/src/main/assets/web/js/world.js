/* ==========================================================================
   AETHER // High-Detail Dual-Layer Global Events Engine
   - Detailed multi-island vector world coastlines (100% offline capable)
   - Layer 1: High-detail 3D Interactive Rotating Earth Globe (plus Cover Mini Globe)
   - Layer 2: High-detail 2D Flat World Map with Reticle Targeting & Regional Zoom
   - Clicking ANY event on 3D Globe (or Cover Globe) smoothly drills down into 2D Map!
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var EVENT_CATEGORIES = {
    tech:        { label: '科技突破', color: '#4285F4', darkColor: '#8AB4F8' },
    geopolitics: { label: '国际时事', color: '#EA4335', darkColor: '#F28B82' },
    economy:     { label: '全球财经', color: '#F9AB00', darkColor: '#FDD663' },
    climate:     { label: '环境科学', color: '#34A853', darkColor: '#81C995' },
    culture:     { label: '人文社科', color: '#9334E6', darkColor: '#C58AF9' }
  };

  var REGIONS = {
    global:   { label: '全球视野', bounds: [-180, 180, -60, 82], center: [18, 22] },
    apac:     { label: '亚太地区', bounds: [65, 165, -45, 58],   center: [115, 22] },
    europe:   { label: '欧洲地区', bounds: [-15, 52, 34, 71],    center: [15, 50] },
    americas: { label: '美洲地区', bounds: [-145, -30, -56, 70], center: [-85, 18] },
    mena:     { label: '中东与非洲', bounds: [-20, 68, -38, 42], center: [25, 12] }
  };

  // High-detail refined vector landmasses [lng, lat] for crisp 3D & 2D rendering
  var WORLD_POLYGONS = [
    // North & Central America (detailed Alaska, California, Baja, Gulf of Mexico, Florida, East Coast, Hudson Bay)
    [[-168,65.5],[-165,61.5],[-162,59],[-158,56],[-152,58.5],[-146,60.5],[-139,59.5],[-134,57],[-130,54],[-127,50.5],[-124.5,48.5],[-124.5,42],[-122.5,37.8],[-120.5,34.5],[-117,32.5],[-114.5,31],[-111,24],[-109.5,23],[-112,28],[-113,31],[-107,23.5],[-104.5,19],[-98,16],[-93,15],[-88,13],[-85,10.5],[-83,8.5],[-79.5,9],[-77.5,8.5],[-79.5,9.5],[-83,10],[-83.5,15],[-88.5,16],[-87,21.5],[-90.5,21],[-91,18.5],[-96,19.2],[-97.5,22.5],[-97.2,26],[-95,29.3],[-90,29],[-87.5,30.2],[-83.5,29.5],[-81.5,25],[-80.1,25.8],[-80.5,28.5],[-81.3,31.5],[-78,34],[-75.5,35.5],[-76,38.5],[-74,40.7],[-70,41.8],[-70.5,43.5],[-67,45],[-64.5,45.5],[-60,46.5],[-64.5,48],[-67,49.5],[-61,50.5],[-55.5,52],[-59,55],[-64,59.5],[-66,60.5],[-72,61.5],[-78,62.5],[-79,55],[-82,53],[-87,56],[-94,58.5],[-94,63],[-88,65],[-83,68.5],[-94,70],[-105,69.5],[-120,70],[-136,69.5],[-150,70.5],[-156.5,71.3],[-163,70],[-166,68.5],[-168,65.5]],
    // Baffin Island & Canadian Arctic
    [[-79,72],[-70,71],[-62,66.5],[-64,62.5],[-72,63.5],[-76,65.5],[-83,69.5],[-79,72]],
    // Cuba & Caribbean
    [[-85,22],[-80,23.2],[-74.2,20.2],[-77.5,19.8],[-82.5,22],[-85,22]],
    [[-74.5,18.5],[-68.5,18.5],[-69.5,19.8],[-73.5,19.8],[-74.5,18.5]],
    // Greenland (detailed fjord perimeter)
    [[-52,60],[-43,59.8],[-39,65],[-33,68],[-22,70.5],[-18,76],[-14,81.5],[-28,83.5],[-50,82.5],[-66,80],[-73,77],[-62,74.5],[-55,70],[-53,65],[-52,60]],
    // Iceland
    [[-24,64.5],[-22,66.2],[-15,66.3],[-13.5,64.8],[-18,63.4],[-22.5,63.9],[-24,64.5]],
    // South America (detailed Andes, Brazil bulge, Patagonia)
    [[-77.5,8.5],[-75.5,10.5],[-71.5,12.2],[-68,11],[-62,10.5],[-58,6.5],[-52,4],[-49,0],[-44,-2.5],[-35,-5.8],[-34.8,-8.5],[-38.5,-13],[-39.5,-18],[-41,-22.5],[-44,-23.2],[-48,-25.5],[-50,-29.5],[-53.5,-34],[-57.5,-35],[-58,-38.5],[-63,-41],[-65.5,-44],[-66,-47.5],[-68.5,-52.5],[-66,-54.8],[-71,-55.5],[-74.5,-52.5],[-75.5,-47],[-73.5,-41],[-72.5,-35],[-71.5,-30],[-70.5,-22],[-71.5,-17],[-77,-12],[-81.3,-4.8],[-80,-2],[-78,1.5],[-77.5,8.5]],
    // Europe (detailed Iberia, France, Italy boot, Greece, Scandinavia)
    [[-9.5,37],[-9.2,40.5],[-9,43.2],[-2,43.4],[-1.5,46],[-4.8,48.4],[-1.5,49.5],[1.8,51],[4.5,52.5],[8.5,54],[8.2,57],[10.5,57.7],[10,54.8],[14,54],[19,54.8],[21,56],[24,57.5],[24.5,59.5],[29.5,60],[21,60.5],[21.5,63.5],[25,65.5],[20,63.5],[17.5,60],[16,56.5],[12.8,55.5],[11,59],[5.5,59],[5,62],[10,64.5],[15,68.5],[20,70],[28,71],[32,69.5],[40,67],[44,68],[56,69],[60,62],[60,54],[52,47],[47,46],[39,45.5],[36.5,45],[33,44.5],[30.5,46],[28.5,43],[29,41.2],[26,40.5],[23.5,38],[22.5,36.5],[20,39.5],[18.5,41.5],[14,45.5],[12.5,44],[16,41.5],[18.3,40],[16,38],[14,40.8],[10.5,44],[7.5,43.8],[5,43.3],[3,42.5],[0.2,39.5],[-2,36.7],[-5.6,36],[-7.5,37.1],[-9.5,37]],
    // Great Britain & Ireland
    [[-5.5,50],[-3,51.4],[-5.2,52],[-3.2,53.5],[-4.8,55],[-5.8,57.8],[-3,58.6],[-1.8,57.5],[-1.5,55.5],[0.2,53.5],[1.8,52.5],[1.4,51.2],[-1.5,50.7],[-5.5,50]],
    [[-10.2,51.8],[-9.5,54.2],[-7.5,55.3],[-5.6,54.8],[-6.1,52.2],[-8.5,51.5],[-10.2,51.8]],
    // Sicily, Sardinia, Corsica
    [[12.5,37.8],[15.6,38.2],[15.1,36.7],[12.5,37.8]],
    [[8.3,41],[9.8,41],[9.6,39],[8.3,39.2],[8.3,41]],
    // Africa (detailed Maghreb, Red Sea, Horn of Africa, Cape, Gulf of Guinea)
    [[-17.5,14.8],[-16.5,19.5],[-17,21],[-13.5,27.5],[-9.8,30.5],[-6,35.8],[0,36],[10.5,37.2],[11,33.5],[15,32.2],[20,32.5],[25,31.5],[32.5,31.2],[34.5,27.8],[37.5,22],[40,15.5],[43.5,12],[49,11.5],[51.3,11.8],[48,5.5],[41.5,-1.5],[39.5,-6.5],[40.5,-11],[40.5,-15.5],[35,-19.8],[35,-24],[31.5,-29],[26,-33.8],[20,-34.8],[18.2,-33.8],[15,-26.5],[12,-17],[12,-6],[9,-1],[9.5,4],[5,4.3],[0,5.6],[-5,5.2],[-7.8,4.5],[-11,6.8],[-14,10],[-16.5,12.5],[-17.5,14.8]],
    // Madagascar
    [[44.2,-25.2],[47,-25],[50.4,-15],[49.3,-12],[46.5,-15.5],[44,-20],[44.2,-25.2]],
    // Asia (detailed Anatolia, Arabia, Persia, India, SE Asia, China, Korea, Siberia, Kamchatka)
    [[26.5,39.5],[29,41.2],[35,42],[41.5,41.5],[39,45.5],[47,46],[52,47],[60,54],[60,62],[56,69],[66,70.5],[73,73],[85,74],[104,77.5],[114,74],[128,73],[142,72.5],[162,70],[178,67],[170,64.5],[165,60],[162,56],[157,51],[156,57],[160,60.5],[152,59.5],[142,59],[136,54.5],[141,51.5],[139,47],[135,43.5],[131,42.5],[128.5,39],[129.5,35.2],[126.5,34.5],[126,37.5],[124,40],[121.5,39],[118,39],[122.5,37.2],[120.5,35.5],[121.8,31.2],[121.5,28],[119,25],[114,22.3],[109.5,21],[106.5,20.5],[109.2,13.5],[105,8.6],[101,13.5],[100,10],[103.8,1.3],[100,5.5],[98,10],[97,16.5],[94.5,16],[92,21.5],[88.5,22],[85,19.5],[80.3,13],[77.5,8.1],[75,12.5],[72.8,19],[69,22.5],[67,24.8],[61.5,25.2],[56.5,26.5],[51.5,29],[48.5,30],[50,26],[54,24.5],[59.5,22.5],[55,17],[45,12.8],[43.3,12.6],[39.5,21],[35,28],[34.5,31.5],[36,36.5],[31,36.8],[27,37.2],[26.5,39.5]],
    // Sri Lanka & Hainan & Taiwan
    [[80,9.8],[81.8,7.4],[80.5,6],[79.8,7.8],[80,9.8]],
    [[108.6,19.2],[110.5,20],[110.4,18.4],[109,18.2],[108.6,19.2]],
    [[120.1,22.5],[121.5,25.3],[121.9,24.6],[120.9,22],[120.1,22.5]],
    // Japan Archipelago (Kyushu, Honshu, Hokkaido)
    [[130,31.2],[131.5,33.5],[130.5,34],[129.6,32.5],[130,31.2]],
    [[131,34],[135.5,34.5],[139.8,35.5],[141,37],[141.8,40.5],[140.2,41.2],[139.5,38],[136.5,37],[133,35.5],[131,34]],
    [[140.2,41.6],[141.6,45.4],[145.5,43.4],[143.2,42],[140.2,41.6]],
    // Philippines (Luzon & Mindanao)
    [[120,14.5],[120.8,18.5],[122.4,17],[122.5,13.5],[120,14.5]],
    [[122,7],[125.5,9.5],[126.5,7],[124.5,5.8],[122,7]],
    // Indonesia (Sumatra, Java, Borneo, Sulawesi, New Guinea)
    [[95.3,5.5],[99.5,3],[105.5,-5.8],[103.5,-4],[97.5,1.5],[95.3,5.5]],
    [[105.5,-6.2],[114.4,-8.2],[113.5,-8.5],[106,-7.2],[105.5,-6.2]],
    [[109,1.5],[117,6.8],[119,1.2],[116,-3.8],[111,-3.2],[109,1.5]],
    [[119,-5],[121.5,1],[125,1.5],[122.5,-4],[119,-5]],
    [[131,-1.5],[141,-2.6],[150.5,-10],[147,-9.5],[141,-8.5],[135,-4.5],[131,-1.5]],
    // Australia & Tasmania
    [[113.5,-22],[119,-20],[123,-16],[129,-14.5],[131,-12],[136.5,-12.2],[136,-15.5],[141,-16.5],[142.5,-10.8],[145.5,-16],[149.5,-21.5],[153.5,-28],[151,-34],[149.8,-37.5],[144.5,-38.5],[138.5,-35.5],[131,-31.8],[122,-34],[115,-34.2],[114.5,-27.5],[113.5,-22]],
    [[144.8,-40.8],[148.2,-41],[147.2,-43.4],[145.2,-42.5],[144.8,-40.8]],
    // New Zealand (North & South Islands)
    [[173,-35],[178,-37.6],[175.5,-41.4],[173.8,-39.2],[173,-35]],
    [[172.5,-41],[174,-41.8],[170.5,-46],[166.5,-46],[168,-44],[172.5,-41]],
    // Antarctica
    [[-180,-72],[-140,-74],[-100,-72],[-64,-64],[-56,-64],[-45,-75],[-10,-70],[30,-69],[75,-68],[125,-66.5],[165,-71],[180,-72],[180,-86],[-180,-86],[-180,-72]]
  ];

  var OCEAN_LABELS = [
    { name: 'PACIFIC OCEAN', lng: -148, lat: 10 },
    { name: 'ATLANTIC OCEAN', lng: -34, lat: 18 },
    { name: 'INDIAN OCEAN', lng: 78, lat: -18 },
    { name: 'EURASIA', lng: 76, lat: 54 },
    { name: 'AMERICAS', lng: -98, lat: 44 },
    { name: 'AFRICA', lng: 20, lat: 4 }
  ];

  var DEFAULT_EVENTS = [
    {
      id: 'gn_def_1',
      title: '美股主要交易所推进 23 小时全天候交易机制与全球盘后流动性升级',
      location: '美国 · 纽约',
      region: 'americas',
      lat: 40.71,
      lng: -74.01,
      category: 'economy',
      impact: '高',
      time: '今日 08:30',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '海外核心证券市场进一步延长交易时段以对接亚太与欧洲时区资金，跨时区定价传导速度明显加快。',
      advice: '持有美股或 QDII 基金者建议检查仓位与止损策略，留意盘前盘后波动放大风险，避免熬夜追涨杀跌。',
      bookmarked: false
    },
    {
      id: 'gn_def_2',
      title: '全球开源大模型算力协作峰会发布新一代端侧推理能效标准',
      location: '美国 · 旧金山',
      region: 'americas',
      lat: 37.77,
      lng: -122.42,
      category: 'tech',
      impact: '高',
      time: '今日 09:05',
      source: '36氪全球',
      url: 'https://36kr.com/',
      summary: '多家头部实验室联合推出轻量化端侧推理开放协议，笔记本与手机离线运行模型的能效提升近 40%。',
      advice: '全球 AI 与算力迭代正在重塑个人效率边界：建议评估自身工作流中可引入的新工具，持续跟进端侧 AI 技能栈。',
      bookmarked: false
    },
    {
      id: 'gn_def_3',
      title: '亚太绿色能源与跨境储能电网合作框架在新加坡达成新共识',
      location: '新加坡',
      region: 'apac',
      lat: 1.35,
      lng: 103.82,
      category: 'climate',
      impact: '高',
      time: '今日 09:40',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '多国能源部门签署区域清洁电力互联备忘录，计划加速跨海高压直流与兆瓦级固态储能节点建设。',
      advice: '绿色能源与储能出海具备中长期确定性：可关注国内新能源设备、电网与储能产业链的海外订单进展。',
      bookmarked: false
    },
    {
      id: 'gn_def_4',
      title: '欧洲央行与多国金融机构联合发布跨境数字结算韧性年度评估',
      location: '德国 · 法兰克福',
      region: 'europe',
      lat: 50.11,
      lng: 8.68,
      category: 'economy',
      impact: '高',
      time: '今日 10:15',
      source: 'FT中文网',
      url: 'https://www.ftchinese.com/',
      summary: '报告重点聚焦欧洲通胀节奏、利率政策路径与跨境即时结算互操作性，提出统一压力测试框架。',
      advice: '宏观利率预期直接影响欧元汇率与全球资产定价：有欧洲留学、差旅或外贸结算需求者可结合汇率条分批换汇。',
      bookmarked: false
    },
    {
      id: 'gn_def_5',
      title: '国际电信联盟公布 6G 低轨卫星直连终端频谱协调最新进展',
      location: '瑞士 · 日内瓦',
      region: 'europe',
      lat: 46.20,
      lng: 6.14,
      category: 'tech',
      impact: '中',
      time: '今日 10:45',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '新一轮天地一体化通信标准草案完成阶段评审，远洋航线与偏远地区的手机直连应急通信加速普及。',
      advice: '卫星通信与低空经济正走向商业落地：近期选购旗舰手机或户外装备时可关注卫星消息支持能力。',
      bookmarked: false
    },
    {
      id: 'gn_def_6',
      title: '日本央行货币政策动向引发亚太外汇与旅游消费市场广泛关注',
      location: '日本 · 东京',
      region: 'apac',
      lat: 35.68,
      lng: 139.65,
      category: 'economy',
      impact: '高',
      time: '今日 11:10',
      source: '中新网财经',
      url: 'https://www.chinanews.com.cn/cj/',
      summary: '市场密切关注日本通胀数据与利率调整窗口，日元汇率波动对跨境旅游、日企供应链及套息交易影响显著。',
      advice: '近期计划赴日旅游或海淘者，建议关注看板中 JPY/CNY 实时汇率变化，在低位分批锁汇以降低出行成本。',
      bookmarked: false
    },
    {
      id: 'gn_def_7',
      title: '国际航天合作论坛聚焦深空探测、气候遥感与商业发射协同',
      location: '中国 · 香港',
      region: 'apac',
      lat: 22.32,
      lng: 114.17,
      category: 'tech',
      impact: '中',
      time: '今日 11:40',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '多国航天机构与科研团队探讨遥感数据开放共享机制，携手应对气候变化、防灾减灾与可持续发展挑战。',
      advice: '商业航天与空天信息产业进入密集催化期：可将其纳入个人行业观察清单，追踪关键商业化落地节点。',
      bookmarked: false
    },
    {
      id: 'gn_def_8',
      title: '中东主要产油国重申能源市场稳定预期，国际油价与航运成本受关注',
      location: '沙特 · 利雅得',
      region: 'mena',
      lat: 24.71,
      lng: 46.68,
      category: 'geopolitics',
      impact: '高',
      time: '今日 12:05',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '产油国组织评估全球原油供需与红海航线安全态势，国际能源与集装箱运价维持区间震荡。',
      advice: '能源与航运扰动易传导至油价及跨境物流成本：外贸从业者宜预留物流缓冲周期，自驾族可留意国内油价调价窗口。',
      bookmarked: false
    },
    {
      id: 'gn_def_9',
      title: '联合国教科文组织扩大全球数字文化遗产与开放学术档案覆盖',
      location: '法国 · 巴黎',
      region: 'europe',
      lat: 48.86,
      lng: 2.35,
      category: 'culture',
      impact: '中',
      time: '今日 12:30',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '通过高精度三维扫描与多语种开放数据库，全球百余座博物馆与古籍馆藏向公众免费开放线上研习。',
      advice: '善用全球免费开放的数字人文与学术资源：可将感兴趣主题摘录到今日复盘，作为长期个人知识库素材。',
      bookmarked: false
    },
    {
      id: 'gn_def_10',
      title: '英国与欧洲多国优化科技人才签证与跨境数字游民居留便利措施',
      location: '英国 · 伦敦',
      region: 'europe',
      lat: 51.51,
      lng: -0.13,
      category: 'geopolitics',
      impact: '中',
      time: '今日 13:00',
      source: 'BBC中文',
      url: 'https://www.bbc.com/zhongwen/simp',
      summary: '多国针对 AI、绿色工程与数字服务领域简化工作签证审批周期，以吸引全球高技能专业人才。',
      advice: '有海外求学、外企求职或跨境远程办公规划者，建议提前查阅目标国官方移民局最新政策与语言认证要求。',
      bookmarked: false
    },
    {
      id: 'gn_def_11',
      title: '东南亚数字经济与跨境即时支付互联规模再创新高',
      location: '东南亚 · 曼谷',
      region: 'apac',
      lat: 13.76,
      lng: 100.50,
      category: 'economy',
      impact: '中',
      time: '今日 13:30',
      source: '中新网财经',
      url: 'https://www.chinanews.com.cn/cj/',
      summary: '东盟多国二维码支付互通与中文旅游服务普及度持续提升，带动区域电商、文旅与本地生活服务增长。',
      advice: '计划赴东南亚自由行或开展出海业务者，可直接利用国内主流移动支付扫码消费，并提前了解当地免签停留天数。',
      bookmarked: false
    },
    {
      id: 'gn_def_12',
      title: '南美清洁矿产与新能源产业链合作加速推进，绿色供应链格局演变',
      location: '巴西 · 圣保罗',
      region: 'americas',
      lat: -23.55,
      lng: -46.63,
      category: 'climate',
      impact: '中',
      time: '今日 14:00',
      source: '中新网国际',
      url: 'https://www.chinanews.com.cn/world/',
      summary: '拉美多国加强锂矿深加工环保标准与清洁电力配套投资，推动全球动力电池上游供应链多元化。',
      advice: '上游资源价格与环保标准变化会影响新能源车及储能成本：可关注相关行业周期拐点，理性看待短期题材炒作。',
      bookmarked: false
    }
  ];

  var CITY_PRESETS = [
    { name: '中国 · 北京', lat: 39.90, lng: 116.40, region: 'apac' },
    { name: '中国 · 上海', lat: 31.23, lng: 121.47, region: 'apac' },
    { name: '中国 · 香港', lat: 22.32, lng: 114.17, region: 'apac' },
    { name: '日本 · 东京', lat: 35.68, lng: 139.69, region: 'apac' },
    { name: '新加坡',      lat: 1.35,  lng: 103.82, region: 'apac' },
    { name: '美国 · 旧金山', lat: 37.77, lng: -122.42, region: 'americas' },
    { name: '美国 · 纽约', lat: 40.71, lng: -74.00, region: 'americas' },
    { name: '美国 · 华盛顿', lat: 38.90, lng: -77.04, region: 'americas' },
    { name: '英国 · 伦敦', lat: 51.51, lng: -0.13, region: 'europe' },
    { name: '法国 · 巴黎', lat: 48.85, lng: 2.35, region: 'europe' },
    { name: '瑞士 · 日内瓦', lat: 46.20, lng: 6.14, region: 'europe' },
    { name: '阿联酋 · 迪拜', lat: 25.20, lng: 55.27, region: 'mena' },
    { name: '巴西 · 圣保罗', lat: -23.55, lng: -46.63, region: 'americas' },
    { name: '澳大利亚 · 悉尼', lat: -33.87, lng: 151.21, region: 'apac' }
  ];

  function generateAdvice(item) {
    if (item && item.advice && String(item.advice).trim()) {
      return String(item.advice).trim();
    }
    var text = (((item && item.title) || '') + ' ' + ((item && item.summary) || '')).toLowerCase();
    var cat = (item && item.category) || 'geopolitics';
    var loc = (item && item.location) || '全球';
    if (/美股|纳斯达克|道琼斯|股市|债市/.test(text)) {
      return '涉及海外核心资本市场波动：持有美股或 QDII 基金者建议检查仓位与风险敞口，避免情绪化追涨杀跌。';
    }
    if (/美联储|央行|降息|加息|利率|通胀/.test(text)) {
      return '宏观利率预期影响全球资产定价与汇率：可关注美元/人民币汇率与稳健资产配置节奏，避免高杠杆操作。';
    }
    if (/汇率|美元|日元|欧元|黄金|原油|石油/.test(text)) {
      return '汇市与大宗商品波动传导较快：近期有换汇、海外消费或跨境采购计划者，可结合实时汇率分批操作。';
    }
    if (/关税|贸易|制裁|供应链|航运/.test(text)) {
      return '跨境贸易与供应链扰动可能推高成本：相关行业从业者建议提前核查备货周期与替代物流方案。';
    }
    if (/\bai\b|大模型|人工智能|芯片|半导体|算力|机器人|开源/.test(text)) {
      return '全球 AI 与科技演进加速：建议评估自身工作流可引入的新工具，持续保持核心技能迭代。';
    }
    if (/签证|免签|航班|航空|旅游|地震|台风|预警/.test(text)) {
      return '涉及 ' + loc + ' 周边出行与安全动态：近期有出境计划者请提前确认航司政策、签证要求与安全提醒。';
    }
    if (cat === 'climate') {
      return '气候与能源转型持续影响产业与出行成本：可关注绿色能源趋势，日常安排留意极端天气预警。';
    }
    if (cat === 'culture') {
      return '跨文化与社会趋势有助于拓宽视野：可点击原文深入了解，或一键摘录进今日复盘沉淀知识。';
    }
    return '建议点击原文链接核实多方信源；如与你的工作、资产配置或出行相关，可一键加入今日待办跟进。';
  }

  function createDefaultEvents() {
    return DEFAULT_EVENTS.map(function (e) { return Object.assign({}, e); });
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

  function fetchGlobalNews(options) {
    var forceFresh = Boolean(options && options.fresh);
    var qs = forceFresh ? ('?fresh=1&_t=' + Date.now()) : '';
    var candidates = [];
    var fallbackOrigin = getFallbackBackendOrigin();
    if (isHttpOrigin()) {
      candidates.push('/api/global-news' + qs);
    }
    var directUrl = fallbackOrigin + '/api/global-news' + qs;
    if (!isHttpOrigin() || (window.location && window.location.origin !== fallbackOrigin)) {
      candidates.push(directUrl);
    } else {
      candidates.push('/api/global-news' + (qs ? (qs + '&r=1') : '?r=1'));
    }

    var idx = 0;
    function attempt() {
      return fetchJsonWithTimeout(candidates[idx], 14000).then(function (data) {
        if (!data || !data.ok || !Array.isArray(data.items) || !data.items.length) {
          throw new Error('EMPTY_FEED');
        }
        return {
          items: data.items.map(function (it) {
            return Object.assign({}, it, { advice: generateAdvice(it) });
          }),
          sources: Array.isArray(data.sources) ? data.sources : [],
          aiEnhanced: Boolean(data.aiEnhanced),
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

  function isDarkTheme() { return document.documentElement.dataset.theme === 'dark'; }

  function getCategoryColor(cat) {
    var entry = EVENT_CATEGORIES[cat] || EVENT_CATEGORIES.tech;
    return isDarkTheme() ? entry.darkColor : entry.color;
  }

  function degToRad(d) { return d * Math.PI / 180; }

  function roundRect(ctx, x, y, w, h, rad) {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function sizeCanvas(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return null;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(rect.width * dpr);
    var h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: rect.width, h: rect.height };
  }

  function project3DPoint(lng, lat, rotLng, rotLat, cx, cy, r) {
    var phi = degToRad(lat);
    var lam = degToRad(lng + rotLng);
    var tilt = degToRad(rotLat);

    var cosPhi = Math.cos(phi), sinPhi = Math.sin(phi);
    var cosLam = Math.cos(lam), sinLam = Math.sin(lam);

    var x = cosPhi * sinLam;
    var y0 = sinPhi;
    var z0 = cosPhi * cosLam;

    var y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt);
    var z = y0 * Math.sin(tilt) + z0 * Math.cos(tilt);

    return { x: cx + x * r, y: cy - y * r, z: z };
  }

  // Deterministic background starfield for Dark Sapphire Interstellar Globe
  var BG_STARS = (function () {
    var arr = [];
    var s = 1337;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (var i = 0; i < 65; i++) {
      arr.push({ x: rnd(), y: rnd(), r: 0.55 + rnd() * 1.1, a: 0.18 + rnd() * 0.45, tw: rnd() * 6.28 });
    }
    return arr;
  })();

  function getGeoData() {
    var g = window.Aether && window.Aether.GeoData;
    if (g && Array.isArray(g.countries) && g.countries.length) return g;
    return null;
  }

  // Draw a flat [lng0, lat0, lng1, lat1, ...] ring onto the 3D orthographic sphere
  function traceFlatRing3D(ctx, flat, rotLng, rotLat, cx, cy, r) {
    var len = flat.length;
    if (len < 6) return false;
    var anyVis = false;
    var penDown = false;
    var prevX = 0, prevY = 0;
    for (var i = 0; i < len; i += 2) {
      var pt = project3DPoint(flat[i], flat[i + 1], rotLng, rotLat, cx, cy, r);
      if (pt.z > -0.04) {
        anyVis = true;
        if (!penDown) {
          ctx.moveTo(pt.x, pt.y);
          penDown = true;
        } else {
          // Avoid horizon-wrapping chord jumps
          if (Math.hypot(pt.x - prevX, pt.y - prevY) > r * 0.55) {
            ctx.moveTo(pt.x, pt.y);
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        prevX = pt.x;
        prevY = pt.y;
      } else {
        penDown = false;
      }
    }
    return anyVis;
  }

  // Shared Sapphire Interstellar Glass 3D Globe Renderer (Full Stage & Cover Mini-Globe)
  function renderGlobeFrame(canvas, opts) {
    var info = sizeCanvas(canvas);
    if (!info) return [];
    var ctx = info.ctx, w = info.w, h = info.h;
    var dark = isDarkTheme();
    var mini = Boolean(opts.mini);
    var zoom = opts.zoom || 1;

    ctx.clearRect(0, 0, w, h);

    var cx = w * 0.5;
    var cy = h * 0.5;
    var baseR = Math.min(w, h) * (mini ? 0.44 : 0.42);
    var r = baseR * zoom;
    var rotLng = opts.rotLng;
    var rotLat = opts.rotLat;
    var pulsePhase = opts.pulsePhase || 0;
    var events = opts.events || [];
    var selectedId = opts.selectedId;
    var hoveredId = opts.hoveredId;
    var geo = getGeoData();

    // 0. Subtle Deep-Space Starfield (dark mode)
    if (dark && !mini) {
      ctx.save();
      for (var si = 0; si < BG_STARS.length; si++) {
        var st = BG_STARS[si];
        var sx = st.x * w, sy = st.y * h;
        if (Math.hypot(sx - cx, sy - cy) < r * 1.03) continue;
        var alpha = st.a * (0.65 + 0.35 * Math.sin(pulsePhase * Math.PI * 2 + st.tw));
        ctx.fillStyle = 'rgba(200, 224, 255, ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 1. Multi-layered Sapphire / Cyan Atmospheric Fresnel Halo
    var halo = ctx.createRadialGradient(cx, cy, r * 0.86, cx, cy, r * 1.28);
    if (dark) {
      halo.addColorStop(0, 'rgba(56, 152, 255, 0.38)');
      halo.addColorStop(0.38, 'rgba(34, 211, 238, 0.16)');
      halo.addColorStop(0.72, 'rgba(66, 133, 244, 0.06)');
      halo.addColorStop(1, 'rgba(8, 13, 24, 0)');
    } else {
      halo.addColorStop(0, 'rgba(59, 130, 246, 0.24)');
      halo.addColorStop(0.45, 'rgba(56, 189, 248, 0.11)');
      halo.addColorStop(1, 'rgba(244, 247, 252, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // Subtle Precision Orbital Bezel Ring (non-mini)
    if (!mini && zoom <= 1.35) {
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.15)' : 'rgba(59, 130, 246, 0.16)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.09, 0, Math.PI * 2);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.22)' : 'rgba(59, 130, 246, 0.20)';
      for (var t = 0; t < 36; t++) {
        var ang = degToRad(t * 10);
        var tr1 = r * 1.025;
        var tr2 = t % 3 === 0 ? r * 1.065 : r * 1.045;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * tr1, cy + Math.sin(ang) * tr1);
        ctx.lineTo(cx + Math.cos(ang) * tr2, cy + Math.sin(ang) * tr2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Sapphire Glass Ocean Sphere with Volumetric Sunlight + Limb Darkening
    var oceanGrad = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.34, r * 0.05, cx, cy, r);
    if (dark) {
      oceanGrad.addColorStop(0, '#1e4273');
      oceanGrad.addColorStop(0.38, '#102849');
      oceanGrad.addColorStop(0.76, '#09182e');
      oceanGrad.addColorStop(1, '#040a16');
    } else {
      oceanGrad.addColorStop(0, '#f7fbff');
      oceanGrad.addColorStop(0.42, '#d8ebff');
      oceanGrad.addColorStop(0.80, '#a6cdfa');
      oceanGrad.addColorStop(1, '#79aef0');
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = oceanGrad;
    ctx.fill();
    ctx.clip();

    // 3. Fine Graticule + Equator
    var latStep = mini ? 30 : 15;
    var lonStep = mini ? 30 : 15;

    for (var lat = -75; lat <= 75; lat += latStep) {
      var isEq = lat === 0;
      ctx.strokeStyle = isEq
        ? (dark ? 'rgba(251, 188, 5, 0.22)' : 'rgba(245, 158, 11, 0.26)')
        : (dark ? 'rgba(147, 197, 253, 0.065)' : 'rgba(59, 130, 246, 0.095)');
      ctx.lineWidth = isEq ? 1 : 0.55;
      ctx.beginPath();
      var pen = false;
      for (var lng = -180; lng <= 180; lng += 6) {
        var gp = project3DPoint(lng, lat, rotLng, rotLat, cx, cy, r);
        if (gp.z > 0) {
          if (!pen) { ctx.moveTo(gp.x, gp.y); pen = true; }
          else ctx.lineTo(gp.x, gp.y);
        } else pen = false;
      }
      ctx.stroke();
    }

    for (var lon = -180; lon < 180; lon += lonStep) {
      ctx.strokeStyle = (lon % 30 === 0)
        ? (dark ? 'rgba(147, 197, 253, 0.085)' : 'rgba(59, 130, 246, 0.11)')
        : (dark ? 'rgba(147, 197, 253, 0.04)' : 'rgba(59, 130, 246, 0.05)');
      ctx.lineWidth = lon % 30 === 0 ? 0.65 : 0.45;
      ctx.beginPath();
      var pen2 = false;
      for (var la = -84; la <= 84; la += 6) {
        var gp2 = project3DPoint(lon, la, rotLng, rotLat, cx, cy, r);
        if (gp2.z > 0) {
          if (!pen2) { ctx.moveTo(gp2.x, gp2.y); pen2 = true; }
          else ctx.lineTo(gp2.x, gp2.y);
        } else pen2 = false;
      }
      ctx.stroke();
    }

    // 4. Real Precision Country Vector Polygons (Natural Earth 110m)
    var landGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    if (dark) {
      landGrad.addColorStop(0, 'rgba(34, 96, 118, 0.72)');
      landGrad.addColorStop(0.55, 'rgba(24, 72, 92, 0.66)');
      landGrad.addColorStop(1, 'rgba(16, 48, 68, 0.62)');
    } else {
      landGrad.addColorStop(0, '#eaf5ee');
      landGrad.addColorStop(0.55, '#d5ecd9');
      landGrad.addColorStop(1, '#c0e1c9');
    }

    ctx.fillStyle = landGrad;
    ctx.strokeStyle = dark ? 'rgba(118, 214, 255, 0.42)' : 'rgba(37, 99, 175, 0.36)';
    ctx.lineWidth = mini ? 0.6 : (zoom > 1.3 ? 0.95 : 0.75);
    ctx.lineJoin = 'round';

    if (geo) {
      for (var ci = 0; ci < geo.countries.length; ci++) {
        ctx.beginPath();
        if (traceFlatRing3D(ctx, geo.countries[ci], rotLng, rotLat, cx, cy, r)) {
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // 4b. Highlight China 34 Provincial Borders with delicate luminous silk lines
      ctx.save();
      ctx.fillStyle = dark ? 'rgba(42, 128, 146, 0.22)' : 'rgba(66, 133, 244, 0.08)';
      ctx.strokeStyle = dark ? 'rgba(125, 226, 255, 0.62)' : 'rgba(29, 78, 216, 0.44)';
      ctx.lineWidth = mini ? 0.5 : (zoom > 1.3 ? 0.85 : 0.65);
      for (var pi = 0; pi < geo.chinaProvinces.length; pi++) {
        ctx.beginPath();
        if (traceFlatRing3D(ctx, geo.chinaProvinces[pi], rotLng, rotLat, cx, cy, r)) {
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    } else {
      WORLD_POLYGONS.forEach(function (poly) {
        ctx.beginPath();
        var anyVis = false, penDown = false;
        for (var i = 0; i < poly.length; i++) {
          var pt = project3DPoint(poly[i][0], poly[i][1], rotLng, rotLat, cx, cy, r);
          if (pt.z > -0.05) {
            anyVis = true;
            if (!penDown) { ctx.moveTo(pt.x, pt.y); penDown = true; }
            else ctx.lineTo(pt.x, pt.y);
          } else penDown = false;
        }
        if (anyVis) { ctx.closePath(); ctx.fill(); ctx.stroke(); }
      });
    }

    // 4c. Subtle City Starlight Points + Progressive Country/Province/City Labels on 3D Globe
    if (geo) {
      var placed3D = [];
      function canPlace3D(x, y, bw, bh) {
        for (var q = 0; q < placed3D.length; q++) {
          var b = placed3D[q];
          if (!(x + bw < b.x || x > b.x + b.w || y + bh < b.y || y > b.y + b.h)) return false;
        }
        placed3D.push({ x: x, y: y, w: bw, h: bh });
        return true;
      }

      // Glowing micro city starlights (Tier 1 cities)
      ctx.save();
      for (var k = 0; k < geo.cityLabels.length; k++) {
        var cItem = geo.cityLabels[k];
        if (cItem[3] !== 1 && zoom < 1.5) continue;
        var cp = project3DPoint(cItem[1], cItem[2], rotLng, rotLat, cx, cy, r);
        if (cp.z <= 0.16) continue;
        var cAlpha = Math.min(1, (cp.z - 0.16) * 2.2);
        ctx.fillStyle = dark
          ? ('rgba(253, 224, 71, ' + (0.68 * cAlpha).toFixed(2) + ')')
          : ('rgba(37, 99, 235, ' + (0.55 * cAlpha).toFixed(2) + ')');
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, mini ? 1.15 : (cItem[3] === 1 ? 1.8 : 1.3), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!mini) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Country labels (always visible at Tier 1; Tier 2 appears at zoom >= 1.2)
        ctx.font = '600 10.5px "Inter", "Microsoft YaHei UI", sans-serif';
        for (var cl = 0; cl < geo.countryLabels.length; cl++) {
          var co = geo.countryLabels[cl];
          if (co[3] > 1 && zoom < 1.2) continue;
          // When zoomed into China, hide the giant "中国" label so provinces shine cleanly
          if (co[0] === '中国' && zoom >= 1.45) continue;
          var cop = project3DPoint(co[1], co[2], rotLng, rotLat, cx, cy, r);
          if (cop.z < 0.30) continue;
          var tw = ctx.measureText(co[0]).width + 8;
          if (!canPlace3D(cop.x - tw / 2, cop.y - 7, tw, 14)) continue;
          var aCo = Math.min(0.88, (cop.z - 0.25) * 1.6);
          ctx.fillStyle = dark
            ? ('rgba(219, 234, 254, ' + aCo.toFixed(2) + ')')
            : ('rgba(30, 58, 138, ' + (aCo * 0.85).toFixed(2) + ')');
          ctx.fillText(co[0], cop.x, cop.y);
        }

        // China province labels appear smoothly when zoomed in (>= 1.25x)
        if (zoom >= 1.22) {
          ctx.font = '600 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
          for (var pl = 0; pl < geo.provinceLabels.length; pl++) {
            var pv = geo.provinceLabels[pl];
            var pvp = project3DPoint(pv[1], pv[2], rotLng, rotLat, cx, cy, r);
            if (pvp.z < 0.36) continue;
            var ptw = ctx.measureText(pv[0]).width + 6;
            if (!canPlace3D(pvp.x - ptw / 2, pvp.y - 6, ptw, 12)) continue;
            var aPv = Math.min(0.85, (pvp.z - 0.32) * 1.8);
            ctx.fillStyle = dark
              ? ('rgba(125, 226, 255, ' + aPv.toFixed(2) + ')')
              : ('rgba(29, 78, 216, ' + (aPv * 0.85).toFixed(2) + ')');
            ctx.fillText(pv[0], pvp.x, pvp.y);
          }
        }

        // Key city names appear when zoomed >= 1.45x
        if (zoom >= 1.45) {
          ctx.font = '500 9px "Inter", "Microsoft YaHei UI", sans-serif';
          ctx.textAlign = 'left';
          for (var ct = 0; ct < geo.cityLabels.length; ct++) {
            var ci2 = geo.cityLabels[ct];
            if (ci2[3] > 1 && zoom < 1.85) continue;
            var cip = project3DPoint(ci2[1], ci2[2], rotLng, rotLat, cx, cy, r);
            if (cip.z < 0.38) continue;
            var ctw = ctx.measureText(ci2[0]).width + 8;
            if (!canPlace3D(cip.x + 4, cip.y - 6, ctw, 12)) continue;
            ctx.fillStyle = dark ? 'rgba(254, 240, 138, 0.88)' : 'rgba(15, 23, 42, 0.78)';
            ctx.fillText(ci2[0], cip.x + 4, cip.y);
          }
        }
        ctx.restore();
      }
    }

    // 5. Geodesic Event Arcs + Elevated 3D Beacons
    var visibleItems = [];
    var pins = [];
    events.forEach(function (ev, idx) {
      var pr = project3DPoint(ev.lng, ev.lat, rotLng, rotLat, cx, cy, r);
      if (pr.z > 0.04) {
        visibleItems.push({ ev: ev, p: pr, idx: idx });
      }
    });

    if (visibleItems.length >= 2) {
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.42)' : 'rgba(66, 133, 244, 0.36)';
      ctx.lineWidth = mini ? 1 : 1.35;
      ctx.setLineDash([3, 4]);
      for (var ak = 0; ak < Math.min(3, visibleItems.length - 1); ak++) {
        var a = visibleItems[ak].p;
        var b = visibleItems[ak + 1].p;
        var mx = (a.x + b.x) / 2;
        var my = (a.y + b.y) / 2 - (mini ? 12 : 26);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    visibleItems.forEach(function (item) {
      var ev = item.ev;
      var p = item.p;
      var color = getCategoryColor(ev.category);
      var isSel = ev.id === selectedId;
      var isHov = ev.id === hoveredId;

      var nx = (p.x - cx) / r;
      var ny = (p.y - cy) / r;
      var stemLen = mini ? 6 : (isSel || isHov ? 16 : 10);
      var tipX = p.x + nx * stemLen;
      var tipY = p.y + ny * stemLen;

      pins.push({ id: ev.id, x: tipX, y: tipY, baseX: p.x, baseY: p.y, ev: ev });

      var pulse = (pulsePhase + Math.abs(ev.lat) * 0.03) % 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + pulse * (mini ? 9 : (isSel ? 20 : 13)), 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0, (1 - pulse) * (isSel ? 0.9 : 0.6));
      ctx.lineWidth = isSel ? 2 : 1.3;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, mini ? 2 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tipX, tipY);
      ctx.strokeStyle = color;
      ctx.lineWidth = isSel ? 2 : 1.4;
      ctx.stroke();

      var headR = mini ? (isHov ? 5 : 4) : (isSel || isHov ? 8.5 : 6.5);
      ctx.beginPath();
      ctx.arc(tipX, tipY, headR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = dark ? '#0b1220' : '#ffffff';
      ctx.stroke();

      if (!mini) {
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = dark ? '#0b1220' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(item.idx + 1), tipX, tipY + 0.5);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        if (isSel || isHov) {
          ctx.font = '600 11.5px "Inter", "Microsoft YaHei UI", sans-serif';
          var lbl = ev.location + ' · 点击进2D地图';
          var tw = ctx.measureText(lbl).width;
          var lx = tipX + 12;
          var ly = tipY - 6;
          if (lx + tw + 14 > w - 8) lx = tipX - tw - 22;
          ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.96)';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          roundRect(ctx, lx, ly - 11, tw + 12, 21, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = dark ? '#f1f5f9' : '#202124';
          ctx.fillText(lbl, lx + 6, ly + 3);
        }
      }
    });

    // Inner atmosphere limb gloss & Fresnel sheen
    var gloss = ctx.createRadialGradient(cx - r * 0.40, cy - r * 0.40, r * 0.04, cx, cy, r);
    gloss.addColorStop(0, dark ? 'rgba(186, 230, 253, 0.16)' : 'rgba(255, 255, 255, 0.24)');
    gloss.addColorStop(0.32, 'rgba(255, 255, 255, 0)');
    gloss.addColorStop(0.80, 'rgba(0, 0, 0, 0)');
    gloss.addColorStop(1, dark ? 'rgba(2, 6, 23, 0.48)' : 'rgba(29, 78, 216, 0.18)');
    ctx.fillStyle = gloss;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.restore();

    // Crisp sapphire glass rim outline
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.46)' : 'rgba(59, 130, 246, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    return pins;
  }

  /* ========================================================================
     Full Dual-Layer Viewport
     - Layer 1: Sapphire 3D Globe (drag rotate + wheel zoom + click-to-2D)
     - Layer 2: Interactive 2D Atlas (wheel zoom 1x-10x, drag pan, pinch, LOD)
     ======================================================================== */

  function createViewport(options) {
    var globeCanvas = options.globeCanvas;
    var mapCanvas = options.mapCanvas;
    var tooltipEl = options.tooltipEl;
    var onSelectEvent = options.onSelectEvent || function () {};
    var onLayerChange = options.onLayerChange || function () {};
    var onRegionChange = options.onRegionChange || function () {};

    var layer = 'globe';
    var region = 'global';
    var events = [];
    var selectedId = null;
    var hoveredId = null;

    // 3D Globe Camera
    var rotLng = -105;
    var rotLat = 24;
    var targetRotLng = null;
    var targetRotLat = null;
    var globeZoom = 1.0;
    var targetGlobeZoom = 1.0;
    var isDragging = false;
    var dragStartX = 0, dragStartY = 0, dragStartLng = 0, dragStartLat = 0;
    var autoRotate = true;

    // 2D Map Camera (bounds-relative zoom & center)
    var mapZoom = 1.0;
    var targetMapZoom = 1.0;
    var mapCenterLng = 15;
    var mapCenterLat = 12;
    var targetMapCenterLng = 15;
    var targetMapCenterLat = 12;
    var isMapDragging = false;
    var mapDragStartX = 0, mapDragStartY = 0;
    var mapDragStartLng = 0, mapDragStartLat = 0;
    var activePointers = {};
    var lastPinchDist = 0;

    var animFrame = null;
    var pulsePhase = 0;
    var visible = false;

    var globePins = [];
    var mapPins = [];

    // Zoom control DOM elements (optional, inside .geo-canvas-wrap)
    var zoomInBtn = document.getElementById('btn-world-zoom-in');
    var zoomOutBtn = document.getElementById('btn-world-zoom-out');
    var zoomResetBtn = document.getElementById('btn-world-zoom-reset');
    var zoomLabelEl = document.getElementById('world-zoom-level');

    function updateZoomReadout() {
      if (!zoomLabelEl) return;
      var z = layer === 'globe' ? targetGlobeZoom : targetMapZoom;
      zoomLabelEl.textContent = z.toFixed(1) + '×';
    }

    function getBaseBounds() {
      var reg = REGIONS[region] || REGIONS.global;
      return reg.bounds;
    }

    function computeActive2DBounds(z, cLng, cLat) {
      var base = getBaseBounds();
      var baseSpanLng = base[1] - base[0];
      var baseSpanLat = base[3] - base[2];
      var spanLng = baseSpanLng / z;
      var spanLat = baseSpanLat / z;

      var minLng = cLng - spanLng / 2;
      var maxLng = cLng + spanLng / 2;
      var minLat = cLat - spanLat / 2;
      var maxLat = cLat + spanLat / 2;

      // Clamp cleanly inside global [-180, 180] and [-65, 84]
      if (minLng < -180) { maxLng += (-180 - minLng); minLng = -180; }
      if (maxLng > 180)  { minLng -= (maxLng - 180); maxLng = 180; }
      if (minLat < -65)  { maxLat += (-65 - minLat); minLat = -65; }
      if (maxLat > 84)   { minLat -= (maxLat - 84); maxLat = 84; }

      return [minLng, maxLng, minLat, maxLat];
    }

    function reset2DCameraForRegion(regKey) {
      var b = (REGIONS[regKey] || REGIONS.global).bounds;
      mapZoom = 1.0;
      targetMapZoom = 1.0;
      mapCenterLng = (b[0] + b[1]) / 2;
      mapCenterLat = (b[2] + b[3]) / 2;
      targetMapCenterLng = mapCenterLng;
      targetMapCenterLat = mapCenterLat;
      updateZoomReadout();
    }

    reset2DCameraForRegion('global');

    function project2D(lng, lat, bounds, pad, innerW, innerH) {
      var x = pad.left + ((lng - bounds[0]) / (bounds[1] - bounds[0])) * innerW;
      var y = pad.top + ((bounds[3] - lat) / (bounds[3] - bounds[2])) * innerH;
      return { x: x, y: y };
    }

    function unproject2D(px, py, bounds, pad, innerW, innerH) {
      var lng = bounds[0] + ((px - pad.left) / innerW) * (bounds[1] - bounds[0]);
      var lat = bounds[3] - ((py - pad.top) / innerH) * (bounds[3] - bounds[2]);
      return { lng: lng, lat: lat };
    }

    function getMapPad() {
      return { top: 18, right: 18, bottom: 26, left: 38 };
    }

    function traceFlatRing2D(ctx, flat, bounds, pad, innerW, innerH) {
      var len = flat.length;
      if (len < 6) return;
      for (var i = 0; i < len; i += 2) {
        var pt = project2D(flat[i], flat[i + 1], bounds, pad, innerW, innerH);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
    }

    function drawFlatMap() {
      var info = sizeCanvas(mapCanvas);
      if (!info) return;
      var ctx = info.ctx, w = info.w, h = info.h;
      var dark = isDarkTheme();
      var geo = getGeoData();

      ctx.clearRect(0, 0, w, h);

      var bounds = computeActive2DBounds(mapZoom, mapCenterLng, mapCenterLat);
      var pad = getMapPad();
      var innerW = Math.max(40, w - pad.left - pad.right);
      var innerH = Math.max(40, h - pad.top - pad.bottom);
      var spanLng = bounds[1] - bounds[0];
      var effScale = 360 / Math.max(10, spanLng); // 1.0 = whole world, ~2.5 = Asia/China, 6+ = city detail

      // Rich Sapphire Ocean Gradient
      var seaGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      if (dark) {
        seaGrad.addColorStop(0, '#091426');
        seaGrad.addColorStop(0.5, '#0f213b');
        seaGrad.addColorStop(1, '#081222');
      } else {
        seaGrad.addColorStop(0, '#dfeeff');
        seaGrad.addColorStop(0.5, '#edf5ff');
        seaGrad.addColorStop(1, '#d6e8fe');
      }

      ctx.fillStyle = seaGrad;
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.fill();

      ctx.save();
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.clip();

      // Adaptive Coordinate Grid based on current zoom span
      var step = spanLng > 220 ? 30 : (spanLng > 100 ? 15 : (spanLng > 45 ? 10 : (spanLng > 20 ? 5 : 2)));
      var minorStep = step >= 10 ? step / 2 : step;

      ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.06)' : 'rgba(59, 130, 246, 0.08)';
      ctx.lineWidth = 0.6;
      for (var mlon = Math.ceil(bounds[0] / minorStep) * minorStep; mlon <= bounds[1]; mlon += minorStep) {
        var mp1 = project2D(mlon, bounds[3], bounds, pad, innerW, innerH);
        var mp2 = project2D(mlon, bounds[2], bounds, pad, innerW, innerH);
        ctx.beginPath(); ctx.moveTo(mp1.x, mp1.y); ctx.lineTo(mp2.x, mp2.y); ctx.stroke();
      }
      for (var mlat = Math.ceil(bounds[2] / minorStep) * minorStep; mlat <= bounds[3]; mlat += minorStep) {
        var mpl = project2D(bounds[0], mlat, bounds, pad, innerW, innerH);
        var mpr = project2D(bounds[1], mlat, bounds, pad, innerW, innerH);
        ctx.beginPath(); ctx.moveTo(mpl.x, mpl.y); ctx.lineTo(mpr.x, mpr.y); ctx.stroke();
      }

      // Highlighted Equator
      if (bounds[2] <= 0 && bounds[3] >= 0) {
        var eqL = project2D(bounds[0], 0, bounds, pad, innerW, innerH);
        var eqR = project2D(bounds[1], 0, bounds, pad, innerW, innerH);
        ctx.save();
        ctx.strokeStyle = dark ? 'rgba(251, 188, 5, 0.22)' : 'rgba(245, 158, 11, 0.32)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(eqL.x, eqL.y); ctx.lineTo(eqR.x, eqR.y); ctx.stroke();
        ctx.restore();
      }

      // Subtle Ocean Watermarks
      if (effScale < 3.5) {
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = dark ? 'rgba(125, 211, 252, 0.14)' : 'rgba(37, 99, 235, 0.14)';
        ctx.textAlign = 'center';
        OCEAN_LABELS.forEach(function (lbl) {
          if (lbl.lng >= bounds[0] && lbl.lng <= bounds[1] && lbl.lat >= bounds[2] && lbl.lat <= bounds[3]) {
            var lp = project2D(lbl.lng, lbl.lat, bounds, pad, innerW, innerH);
            ctx.fillText(lbl.name, lp.x, lp.y);
          }
        });
        ctx.textAlign = 'left';
      }

      // High-Detail Countries + China 34 Provinces
      ctx.save();
      var landFill = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      if (dark) {
        landFill.addColorStop(0, '#183b4c');
        landFill.addColorStop(1, '#122b3a');
      } else {
        landFill.addColorStop(0, '#e6f4ea');
        landFill.addColorStop(1, '#cfe8d6');
      }
      ctx.fillStyle = landFill;
      ctx.strokeStyle = dark ? 'rgba(118, 214, 255, 0.45)' : 'rgba(37, 99, 175, 0.36)';
      ctx.lineWidth = effScale > 3 ? 1.1 : 0.85;
      ctx.lineJoin = 'round';

      if (geo) {
        for (var ci = 0; ci < geo.countries.length; ci++) {
          ctx.beginPath();
          traceFlatRing2D(ctx, geo.countries[ci], bounds, pad, innerW, innerH);
          ctx.fill();
          ctx.stroke();
        }

        // China 34 Provincial Boundaries (crisp sapphire/cyan borders)
        ctx.fillStyle = dark ? 'rgba(40, 124, 148, 0.24)' : 'rgba(66, 133, 244, 0.08)';
        ctx.strokeStyle = dark ? 'rgba(125, 226, 255, 0.65)' : 'rgba(29, 78, 216, 0.46)';
        ctx.lineWidth = effScale > 3 ? 1.05 : 0.72;
        for (var pi = 0; pi < geo.chinaProvinces.length; pi++) {
          ctx.beginPath();
          traceFlatRing2D(ctx, geo.chinaProvinces[pi], bounds, pad, innerW, innerH);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        WORLD_POLYGONS.forEach(function (poly) {
          ctx.beginPath();
          for (var i = 0; i < poly.length; i++) {
            var pt = project2D(poly[i][0], poly[i][1], bounds, pad, innerW, innerH);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
      }
      ctx.restore();

      // Progressive LOD Labels (Country -> Province -> Tier 1 Cities -> Tier 2 Cities)
      if (geo) {
        var placedGeo = [];
        function canPlaceGeo(x, y, bw, bh) {
          for (var q = 0; q < placedGeo.length; q++) {
            var b = placedGeo[q];
            if (!(x + bw < b.x || x > b.x + b.w || y + bh < b.y || y > b.y + b.h)) return false;
          }
          placedGeo.push({ x: x, y: y, w: bw, h: bh });
          return true;
        }

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1. Country names
        ctx.font = '600 10.5px "Inter", "Microsoft YaHei UI", sans-serif';
        for (var cl = 0; cl < geo.countryLabels.length; cl++) {
          var co = geo.countryLabels[cl];
          if (co[3] > 1 && effScale < 1.55) continue;
          if (co[0] === '中国' && effScale >= 2.2) continue; // reveal provinces instead
          if (co[1] < bounds[0] || co[1] > bounds[1] || co[2] < bounds[2] || co[2] > bounds[3]) continue;
          var cp = project2D(co[1], co[2], bounds, pad, innerW, innerH);
          var tw = ctx.measureText(co[0]).width + 10;
          if (!canPlaceGeo(cp.x - tw / 2, cp.y - 7, tw, 14)) continue;
          ctx.fillStyle = dark ? 'rgba(219, 234, 254, 0.72)' : 'rgba(30, 58, 138, 0.68)';
          ctx.fillText(co[0], cp.x, cp.y);
        }

        // 2. China 34 Province names (appear cleanly at effScale >= 1.8)
        if (effScale >= 1.8) {
          ctx.font = '600 10px "Inter", "Microsoft YaHei UI", sans-serif';
          for (var pl = 0; pl < geo.provinceLabels.length; pl++) {
            var pv = geo.provinceLabels[pl];
            if (pv[1] < bounds[0] || pv[1] > bounds[1] || pv[2] < bounds[2] || pv[2] > bounds[3]) continue;
            var pp = project2D(pv[1], pv[2], bounds, pad, innerW, innerH);
            var ptw = ctx.measureText(pv[0]).width + 8;
            if (!canPlaceGeo(pp.x - ptw / 2, pp.y - 6, ptw, 12)) continue;
            ctx.fillStyle = dark ? 'rgba(125, 226, 255, 0.84)' : 'rgba(29, 78, 216, 0.78)';
            ctx.fillText(pv[0], pp.x, pp.y);
          }
        }

        // 3. Key Cities (dots + labels progressively from effScale >= 2.6)
        if (effScale >= 2.4) {
          ctx.font = '500 9.5px "Inter", "Microsoft YaHei UI", sans-serif';
          ctx.textAlign = 'left';
          for (var ct = 0; ct < geo.cityLabels.length; ct++) {
            var ci2 = geo.cityLabels[ct];
            if (ci2[3] > 1 && effScale < 4.2) continue;
            if (ci2[1] < bounds[0] || ci2[1] > bounds[1] || ci2[2] < bounds[2] || ci2[2] > bounds[3]) continue;
            var ctp = project2D(ci2[1], ci2[2], bounds, pad, innerW, innerH);
            // City dot
            ctx.fillStyle = dark ? 'rgba(253, 224, 71, 0.88)' : 'rgba(37, 99, 235, 0.78)';
            ctx.beginPath();
            ctx.arc(ctp.x, ctp.y, ci2[3] === 1 ? 2.2 : 1.7, 0, Math.PI * 2);
            ctx.fill();

            var ctw = ctx.measureText(ci2[0]).width + 8;
            if (canPlaceGeo(ctp.x + 4, ctp.y - 6, ctw, 12)) {
              ctx.fillStyle = dark ? 'rgba(241, 245, 249, 0.86)' : 'rgba(15, 23, 42, 0.78)';
              ctx.fillText(ci2[0], ctp.x + 5, ctp.y);
            }
          }
        }
        ctx.restore();
      }

      // Selected Event Precision Targeting Reticle Crosshair
      var selEv = events.find(function (e) { return e.id === selectedId; });
      if (selEv && selEv.lng >= bounds[0] && selEv.lng <= bounds[1] && selEv.lat >= bounds[2] && selEv.lat <= bounds[3]) {
        var sp = project2D(selEv.lng, selEv.lat, bounds, pad, innerW, innerH);
        var selColor = getCategoryColor(selEv.category);
        ctx.save();
        ctx.strokeStyle = selColor;
        ctx.globalAlpha = 0.28;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pad.left, sp.y); ctx.lineTo(pad.left + innerW, sp.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(sp.x, pad.top); ctx.lineTo(sp.x, pad.top + innerH); ctx.stroke();
        ctx.restore();
      }

      // Draw Event Pins with smart collision avoidance
      mapPins = [];
      var placedLabels = [];
      events.forEach(function (ev, idx) {
        if (ev.lng < bounds[0] - 8 || ev.lng > bounds[1] + 8 || ev.lat < bounds[2] - 8 || ev.lat > bounds[3] + 8) {
          return;
        }
        var pt = project2D(ev.lng, ev.lat, bounds, pad, innerW, innerH);
        var color = getCategoryColor(ev.category);
        var isSel = ev.id === selectedId;
        var isHov = ev.id === hoveredId;

        mapPins.push({ id: ev.id, x: pt.x, y: pt.y, ev: ev });

        if (isSel) {
          var pulse = pulsePhase % 1;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 9 + pulse * 22, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.globalAlpha = Math.max(0, 1 - pulse);
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        var pinR = isSel || isHov ? 11 : 8.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pinR, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = dark ? '#0b1220' : '#ffffff';
        ctx.stroke();

        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = dark ? '#0b1220' : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), pt.x, pt.y + 0.5);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.font = (isSel ? '700 ' : '600 ') + '11px "Inter", "Microsoft YaHei UI", sans-serif';
        var shortLoc = ev.location.split('·').pop().trim();
        var tw = ctx.measureText(shortLoc).width;
        var lx = pt.x + pinR + 6;
        var ly = pt.y + 4;
        if (lx + tw + 12 > w - pad.right) lx = pt.x - pinR - tw - 14;

        var boxW = tw + 10;
        var boxH = 18;
        for (var attempt = 0; attempt < 5; attempt++) {
          var collides = placedLabels.some(function (b) {
            return !(lx + boxW < b.x || lx > b.x + b.w || (ly - 12) + boxH < b.y || (ly - 12) > b.y + b.h);
          });
          if (!collides) break;
          ly += (attempt % 2 === 0 ? -20 : 40);
        }
        placedLabels.push({ x: lx - 5, y: ly - 12, w: boxW, h: boxH });

        ctx.fillStyle = isSel
          ? color
          : (dark ? 'rgba(15, 23, 42, 0.90)' : 'rgba(255, 255, 255, 0.94)');
        ctx.strokeStyle = isSel ? color : (dark ? 'rgba(125,211,252,0.22)' : 'rgba(60,64,67,0.14)');
        ctx.lineWidth = 1;
        roundRect(ctx, lx - 5, ly - 12, boxW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSel
          ? (dark ? '#0b1220' : '#ffffff')
          : (dark ? '#f1f5f9' : '#202124');
        ctx.fillText(shortLoc, lx, ly);
      });

      // Minimalist Compass Rose Badge (top-right inside map, clear of bottom-right zoom controls)
      var crX = pad.left + innerW - 24;
      var crY = pad.top + 26;
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.35)' : 'rgba(25, 103, 210, 0.35)';
      ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.74)' : 'rgba(255, 255, 255, 0.80)';
      ctx.beginPath(); ctx.arc(crX, crY, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ea4335';
      ctx.beginPath(); ctx.moveTo(crX, crY - 9); ctx.lineTo(crX - 3, crY); ctx.lineTo(crX + 3, crY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark ? '#94a3b8' : '#5f6368';
      ctx.beginPath(); ctx.moveTo(crX, crY + 9); ctx.lineTo(crX - 3, crY); ctx.lineTo(crX + 3, crY); ctx.closePath(); ctx.fill();
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = dark ? '#e2e8f0' : '#202124';
      ctx.fillText('N', crX, crY - 16);
      ctx.restore();

      ctx.restore();

      // Axis Degree Ticks
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = dark ? '#9aa0a6' : '#5f6368';
      ctx.textAlign = 'center';
      for (var alon = Math.ceil(bounds[0] / step) * step; alon <= bounds[1]; alon += step) {
        var px = project2D(alon, bounds[2], bounds, pad, innerW, innerH).x;
        var lonLbl = alon === 0 ? '0°' : (alon > 0 ? alon.toFixed(0) + '°E' : Math.abs(alon).toFixed(0) + '°W');
        ctx.fillText(lonLbl, px, h - 8);
      }
      ctx.textAlign = 'right';
      for (var alat = Math.ceil(bounds[2] / step) * step; alat <= bounds[3]; alat += step) {
        var py = project2D(bounds[0], alat, bounds, pad, innerW, innerH).y;
        var latLbl = alat === 0 ? '0°' : (alat > 0 ? alat.toFixed(0) + '°N' : Math.abs(alat).toFixed(0) + '°S');
        ctx.fillText(latLbl, pad.left - 6, py + 3);
      }
      ctx.textAlign = 'left';

      ctx.strokeStyle = dark ? 'rgba(125, 211, 252, 0.28)' : 'rgba(59, 130, 246, 0.25)';
      ctx.lineWidth = 1.2;
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.stroke();
    }

    function tick() {
      if (!visible) { animFrame = null; return; }
      pulsePhase = (pulsePhase + 0.012) % 1;

      if (layer === 'globe') {
        globeZoom += (targetGlobeZoom - globeZoom) * 0.16;
        if (Math.abs(targetGlobeZoom - globeZoom) < 0.002) globeZoom = targetGlobeZoom;

        if (targetRotLng !== null && targetRotLat !== null && !isDragging) {
          var diffLng = ((targetRotLng - rotLng + 540) % 360) - 180;
          var diffLat = targetRotLat - rotLat;
          rotLng += diffLng * 0.1;
          rotLat += diffLat * 0.1;
          if (Math.abs(diffLng) < 0.3 && Math.abs(diffLat) < 0.3) {
            targetRotLng = null; targetRotLat = null;
          }
        } else if (autoRotate && !isDragging && !hoveredId && globeZoom <= 1.25) {
          rotLng = (rotLng + 0.12) % 360;
        }
        globePins = renderGlobeFrame(globeCanvas, {
          rotLng: rotLng,
          rotLat: rotLat,
          zoom: globeZoom,
          pulsePhase: pulsePhase,
          events: events,
          selectedId: selectedId,
          hoveredId: hoveredId,
          mini: false
        });
      } else {
        // Smooth camera easing on 2D zoom/pan
        mapZoom += (targetMapZoom - mapZoom) * 0.22;
        if (Math.abs(targetMapZoom - mapZoom) < 0.004) mapZoom = targetMapZoom;
        mapCenterLng += (targetMapCenterLng - mapCenterLng) * 0.22;
        mapCenterLat += (targetMapCenterLat - mapCenterLat) * 0.22;
        drawFlatMap();
      }
      animFrame = requestAnimationFrame(tick);
    }

    function ensureRunning() {
      if (visible && !animFrame) animFrame = requestAnimationFrame(tick);
    }

    function findNearestPin(pins, mx, my, maxDist) {
      var best = null, bestD = maxDist;
      pins.forEach(function (pin) {
        var d = Math.hypot(pin.x - mx, pin.y - my);
        if (d < bestD) { bestD = d; best = pin; }
      });
      return best;
    }

    function updateTooltip(pin, clientX, clientY, container) {
      if (!tooltipEl) return;
      if (!pin) { tooltipEl.classList.add('hidden'); return; }
      var rect = container.getBoundingClientRect();
      var cat = EVENT_CATEGORIES[pin.ev.category] || EVENT_CATEGORIES.tech;
      tooltipEl.innerHTML =
        '<div class="map-tip-loc">' + pin.ev.location + ' · <span>' + cat.label + '</span></div>' +
        '<div class="map-tip-title">' + pin.ev.title + '</div>' +
        (layer === 'globe' ? '<div class="map-tip-sub">点击立即跳转至 2D 平面地图精准定位 →</div>' : '');
      tooltipEl.style.left = Math.min(rect.width - 240, Math.max(12, clientX - rect.left + 14)) + 'px';
      tooltipEl.style.top = Math.max(12, clientY - rect.top - 16) + 'px';
      tooltipEl.classList.remove('hidden');
    }

    function zoom2DAtPoint(factor, clientX, clientY) {
      var rect = mapCanvas.getBoundingClientRect();
      var pad = getMapPad();
      var innerW = Math.max(40, rect.width - pad.left - pad.right);
      var innerH = Math.max(40, rect.height - pad.top - pad.bottom);
      var px = (clientX !== undefined) ? (clientX - rect.left) : (pad.left + innerW / 2);
      var py = (clientY !== undefined) ? (clientY - rect.top) : (pad.top + innerH / 2);

      var curBounds = computeActive2DBounds(targetMapZoom, targetMapCenterLng, targetMapCenterLat);
      var anchor = unproject2D(px, py, curBounds, pad, innerW, innerH);

      var nextZoom = Math.max(1.0, Math.min(10.0, targetMapZoom * factor));
      if (Math.abs(nextZoom - targetMapZoom) < 0.001) return;

      var base = getBaseBounds();
      var nextSpanLng = (base[1] - base[0]) / nextZoom;
      var nextSpanLat = (base[3] - base[2]) / nextZoom;
      var fracX = (px - pad.left) / innerW;
      var fracY = (py - pad.top) / innerH;

      var nextMinLng = anchor.lng - fracX * nextSpanLng;
      var nextMaxLat = anchor.lat + fracY * nextSpanLat;

      targetMapZoom = nextZoom;
      targetMapCenterLng = nextMinLng + nextSpanLng / 2;
      targetMapCenterLat = nextMaxLat - nextSpanLat / 2;

      var clamped = computeActive2DBounds(targetMapZoom, targetMapCenterLng, targetMapCenterLat);
      targetMapCenterLng = (clamped[0] + clamped[1]) / 2;
      targetMapCenterLat = (clamped[2] + clamped[3]) / 2;
      updateZoomReadout();
      ensureRunning();
    }

    // 3D Globe Drag + Wheel Zoom + Click-to-2D Drilldown
    globeCanvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.14 : (1 / 1.14);
      targetGlobeZoom = Math.max(0.85, Math.min(2.45, targetGlobeZoom * factor));
      updateZoomReadout();
      ensureRunning();
    }, { passive: false });

    globeCanvas.addEventListener('pointerdown', function (e) {
      isDragging = true;
      targetRotLng = null; targetRotLat = null;
      dragStartX = e.clientX; dragStartY = e.clientY;
      dragStartLng = rotLng; dragStartLat = rotLat;
      globeCanvas.setPointerCapture(e.pointerId);
    });

    globeCanvas.addEventListener('pointermove', function (e) {
      var rect = globeCanvas.getBoundingClientRect();
      var mx = e.clientX - rect.left, my = e.clientY - rect.top;
      if (isDragging) {
        var dragScale = 1 / Math.max(0.85, globeZoom);
        rotLng = dragStartLng + (e.clientX - dragStartX) * 0.42 * dragScale;
        rotLat = Math.max(-65, Math.min(65, dragStartLat + (e.clientY - dragStartY) * 0.35 * dragScale));
        if (tooltipEl) tooltipEl.classList.add('hidden');
        return;
      }
      var hit = findNearestPin(globePins, mx, my, 18);
      hoveredId = hit ? hit.id : null;
      globeCanvas.style.cursor = hit ? 'pointer' : 'grab';
      updateTooltip(hit, e.clientX, e.clientY, globeCanvas.parentElement);
    });

    globeCanvas.addEventListener('pointerup', function (e) {
      var moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
      isDragging = false;
      if (moved < 6) {
        var rect = globeCanvas.getBoundingClientRect();
        var hit = findNearestPin(globePins, e.clientX - rect.left, e.clientY - rect.top, 20);
        if (hit) {
          jumpTo2DForEvent(hit.ev);
          onSelectEvent(hit.ev);
        }
      }
    });

    globeCanvas.addEventListener('pointerleave', function () {
      hoveredId = null;
      if (tooltipEl) tooltipEl.classList.add('hidden');
    });

    globeCanvas.addEventListener('dblclick', function () {
      setLayer('map');
    });

    // 2D Flat Map: Mouse Wheel Zoom (cursor-centered) + Drag Pan + Pinch Zoom + Click Pin
    mapCanvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.2 : (1 / 1.2);
      zoom2DAtPoint(factor, e.clientX, e.clientY);
    }, { passive: false });

    mapCanvas.addEventListener('dblclick', function (e) {
      zoom2DAtPoint(1.8, e.clientX, e.clientY);
    });

    mapCanvas.addEventListener('pointerdown', function (e) {
      activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ptrIds = Object.keys(activePointers);
      if (ptrIds.length === 2) {
        isMapDragging = false;
        var p1 = activePointers[ptrIds[0]], p2 = activePointers[ptrIds[1]];
        lastPinchDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      } else {
        isMapDragging = true;
        mapDragStartX = e.clientX;
        mapDragStartY = e.clientY;
        mapDragStartLng = targetMapCenterLng;
        mapDragStartLat = targetMapCenterLat;
      }
      mapCanvas.setPointerCapture(e.pointerId);
    });

    mapCanvas.addEventListener('pointermove', function (e) {
      if (activePointers[e.pointerId]) {
        activePointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      }
      var ptrIds = Object.keys(activePointers);
      if (ptrIds.length === 2) {
        var p1 = activePointers[ptrIds[0]], p2 = activePointers[ptrIds[1]];
        var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (lastPinchDist > 10 && dist > 10) {
          var ratio = dist / lastPinchDist;
          if (Math.abs(ratio - 1) > 0.02) {
            zoom2DAtPoint(ratio, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
            lastPinchDist = dist;
          }
        }
        return;
      }

      var rect = mapCanvas.getBoundingClientRect();
      if (isMapDragging) {
        var pad = getMapPad();
        var innerW = Math.max(40, rect.width - pad.left - pad.right);
        var innerH = Math.max(40, rect.height - pad.top - pad.bottom);
        var b = computeActive2DBounds(targetMapZoom, mapDragStartLng, mapDragStartLat);
        var dLng = ((e.clientX - mapDragStartX) / innerW) * (b[1] - b[0]);
        var dLat = ((e.clientY - mapDragStartY) / innerH) * (b[3] - b[2]);
        var clamped = computeActive2DBounds(targetMapZoom, mapDragStartLng - dLng, mapDragStartLat + dLat);
        targetMapCenterLng = (clamped[0] + clamped[1]) / 2;
        targetMapCenterLat = (clamped[2] + clamped[3]) / 2;
        mapCenterLng = targetMapCenterLng;
        mapCenterLat = targetMapCenterLat;
        mapCanvas.style.cursor = 'grabbing';
        if (tooltipEl) tooltipEl.classList.add('hidden');
        return;
      }

      var hit = findNearestPin(mapPins, e.clientX - rect.left, e.clientY - rect.top, 20);
      hoveredId = hit ? hit.id : null;
      mapCanvas.style.cursor = hit ? 'pointer' : (targetMapZoom > 1.02 ? 'grab' : 'default');
      updateTooltip(hit, e.clientX, e.clientY, mapCanvas.parentElement);
    });

    function endMapPointer(e) {
      delete activePointers[e.pointerId];
      if (Object.keys(activePointers).length < 2) lastPinchDist = 0;
      if (isMapDragging) {
        var moved = Math.hypot(e.clientX - mapDragStartX, e.clientY - mapDragStartY);
        isMapDragging = false;
        if (moved < 6) {
          var rect = mapCanvas.getBoundingClientRect();
          var hit = findNearestPin(mapPins, e.clientX - rect.left, e.clientY - rect.top, 20);
          if (hit) {
            selectedId = hit.id;
            onSelectEvent(hit.ev);
            ensureRunning();
          }
        }
      }
    }
    mapCanvas.addEventListener('pointerup', endMapPointer);
    mapCanvas.addEventListener('pointercancel', endMapPointer);

    mapCanvas.addEventListener('pointerleave', function () {
      hoveredId = null;
      if (tooltipEl) tooltipEl.classList.add('hidden');
    });

    // Floating Zoom Controls (+ / - / Reset)
    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', function () {
        if (layer === 'globe') {
          targetGlobeZoom = Math.min(2.45, targetGlobeZoom * 1.25);
          updateZoomReadout();
          ensureRunning();
        } else {
          zoom2DAtPoint(1.45);
        }
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', function () {
        if (layer === 'globe') {
          targetGlobeZoom = Math.max(0.85, targetGlobeZoom / 1.25);
          updateZoomReadout();
          ensureRunning();
        } else {
          zoom2DAtPoint(1 / 1.45);
        }
      });
    }
    if (zoomResetBtn) {
      zoomResetBtn.addEventListener('click', function () {
        if (layer === 'globe') {
          targetGlobeZoom = 1.0;
          var c = (REGIONS[region] || REGIONS.global).center;
          targetRotLng = -c[0];
          targetRotLat = c[1];
          updateZoomReadout();
          ensureRunning();
        } else {
          reset2DCameraForRegion(region);
          ensureRunning();
        }
      });
    }

    function setLayer(nextLayer) {
      layer = nextLayer === 'map' ? 'map' : 'globe';
      globeCanvas.classList.toggle('hidden', layer !== 'globe');
      mapCanvas.classList.toggle('hidden', layer !== 'map');
      if (tooltipEl) tooltipEl.classList.add('hidden');
      updateZoomReadout();
      onLayerChange(layer);
      ensureRunning();
    }

    function setRegion(nextRegion) {
      region = REGIONS[nextRegion] ? nextRegion : 'global';
      if (layer === 'globe') {
        var c = REGIONS[region].center;
        targetRotLng = -c[0];
        targetRotLat = c[1];
      }
      reset2DCameraForRegion(region);
      onRegionChange(region);
      ensureRunning();
    }

    function jumpTo2DForEvent(ev) {
      if (!ev) return;
      selectedId = ev.id;
      var targetRegion = (ev.region && REGIONS[ev.region]) ? ev.region : 'global';
      region = targetRegion;
      reset2DCameraForRegion(region);
      // Gently focus on the selected event in 2D map
      targetMapZoom = targetRegion === 'global' ? 2.2 : 1.6;
      targetMapCenterLng = ev.lng;
      targetMapCenterLat = ev.lat;
      var clamped = computeActive2DBounds(targetMapZoom, targetMapCenterLng, targetMapCenterLat);
      targetMapCenterLng = (clamped[0] + clamped[1]) / 2;
      targetMapCenterLat = (clamped[2] + clamped[3]) / 2;
      onRegionChange(region);
      setLayer('map');
    }

    function selectEvent(id, jumpTo2D) {
      selectedId = id;
      var found = events.find(function (e) { return e.id === id; });
      if (found) {
        targetRotLng = -found.lng;
        targetRotLat = Math.max(-50, Math.min(50, found.lat));
        if (jumpTo2D) {
          jumpTo2DForEvent(found);
          return;
        }
      }
      ensureRunning();
    }

    return {
      setEvents: function (list) {
        events = Array.isArray(list) ? list : [];
        if (!selectedId && events.length) selectedId = events[0].id;
        ensureRunning();
      },
      setLayer: setLayer,
      getLayer: function () { return layer; },
      setRegion: setRegion,
      getRegion: function () { return region; },
      selectEvent: selectEvent,
      jumpTo2DForEvent: jumpTo2DForEvent,
      setAutoRotate: function (flag) { autoRotate = Boolean(flag); },
      setVisible: function (flag) { visible = Boolean(flag); if (visible) ensureRunning(); }
    };
  }

  /* ========================================================================
     Cover Page Live Mini 3D Globe Preview Controller
     ======================================================================== */
  function createMiniGlobe(canvas, onPinClick) {
    var events = [];
    var rotLng = -105;
    var pulsePhase = 0;
    var pins = [];
    var hoveredId = null;
    var visible = false;
    var raf = null;

    function loop() {
      if (!visible) { raf = null; return; }
      pulsePhase = (pulsePhase + 0.012) % 1;
      if (!hoveredId) rotLng = (rotLng + 0.22) % 360;
      pins = renderGlobeFrame(canvas, {
        rotLng: rotLng,
        rotLat: 22,
        zoom: 1.0,
        pulsePhase: pulsePhase,
        events: events,
        hoveredId: hoveredId,
        mini: true
      });
      raf = requestAnimationFrame(loop);
    }

    canvas.addEventListener('pointermove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left, my = e.clientY - rect.top;
      var hit = null;
      pins.forEach(function (p) { if (Math.hypot(p.x - mx, p.y - my) < 14) hit = p; });
      hoveredId = hit ? hit.id : null;
      canvas.style.cursor = 'pointer';
    });

    canvas.addEventListener('pointerleave', function () { hoveredId = null; });

    canvas.addEventListener('click', function (e) {
      var rect = canvas.getBoundingClientRect();
      var mx = e.clientX - rect.left, my = e.clientY - rect.top;
      var hit = null;
      pins.forEach(function (p) { if (Math.hypot(p.x - mx, p.y - my) < 16) hit = p; });
      if (hit && onPinClick) {
        e.stopPropagation();
        onPinClick(hit.ev);
      }
    });

    return {
      setEvents: function (list) { events = Array.isArray(list) ? list : []; },
      setVisible: function (flag) {
        visible = Boolean(flag);
        if (visible && !raf) raf = requestAnimationFrame(loop);
      }
    };
  }

  window.Aether.World = {
    EVENT_CATEGORIES: EVENT_CATEGORIES,
    REGIONS: REGIONS,
    CITY_PRESETS: CITY_PRESETS,
    createDefaultEvents: createDefaultEvents,
    generateAdvice: generateAdvice,
    fetchGlobalNews: fetchGlobalNews,
    createViewport: createViewport,
    createMiniGlobe: createMiniGlobe,
    getCategoryColor: getCategoryColor
  };
})();
