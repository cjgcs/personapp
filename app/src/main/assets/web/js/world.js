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
      id: 'ev_1',
      title: '全球开源大模型算力协作峰会发布新一代端侧推理标准',
      location: '美国 · 旧金山',
      region: 'americas',
      lat: 37.77,
      lng: -122.42,
      category: 'tech',
      impact: '高',
      time: '今日 08:30',
      summary: '多家头部实验室联合推出轻量化端侧推理开放协议，笔记本与手机离线运行 10B 级模型的能效提升近 40%。',
      bookmarked: true
    },
    {
      id: 'ev_2',
      title: '亚太绿色能源与跨境储能电网框架在新加坡达成共识',
      location: '新加坡',
      region: 'apac',
      lat: 1.35,
      lng: 103.82,
      category: 'climate',
      impact: '高',
      time: '今日 09:45',
      summary: '多国能源部门签署区域清洁电力互联备忘录，计划三年内建成首批跨海高压直流与兆瓦级固态储能节点。',
      bookmarked: false
    },
    {
      id: 'ev_3',
      title: '国际电信联盟公布 6G 低轨卫星直连终端频谱试验进展',
      location: '瑞士 · 日内瓦',
      region: 'europe',
      lat: 46.20,
      lng: 6.14,
      category: 'tech',
      impact: '中',
      time: '今日 10:20',
      summary: '新一轮天地一体化通信标准草案完成阶段评审，偏远地区与海洋航线的高速低时延直连能力加速落地。',
      bookmarked: false
    },
    {
      id: 'ev_4',
      title: '东亚高端半导体封装与光子互连产线实现量产良率突破',
      location: '中国 · 上海',
      region: 'apac',
      lat: 31.23,
      lng: 121.47,
      category: 'economy',
      impact: '高',
      time: '今日 11:10',
      summary: '新一代硅光共封装（CPO）测试产线良率跃升至商用门槛，显著降低数据中心集群互联功耗。',
      bookmarked: true
    },
    {
      id: 'ev_5',
      title: '欧洲央行与多国智库联合发布数字金融韧性年度评估',
      location: '德国 · 法兰克福',
      region: 'europe',
      lat: 50.11,
      lng: 8.68,
      category: 'economy',
      impact: '中',
      time: '今日 11:50',
      summary: '报告重点聚焦跨境即时结算互操作性与 AI 风险监控规范，提出面向 2027 年的统一压力测试框架。',
      bookmarked: false
    },
    {
      id: 'ev_6',
      title: '联合国教科文组织启动濒危数字文化遗产全球镜像计划',
      location: '法国 · 巴黎',
      region: 'europe',
      lat: 48.85,
      lng: 2.35,
      category: 'culture',
      impact: '关注',
      time: '今日 12:15',
      summary: '利用高精度三维激光扫描与分布式开放档案库，为全球 120 处古籍与建筑遗迹建立永久开放数字孪生。',
      bookmarked: false
    },
    {
      id: 'ev_7',
      title: '东非数字农业与气象微站网络覆盖突破百万农户',
      location: '肯尼亚 · 内罗毕',
      region: 'mena',
      lat: -1.29,
      lng: 36.82,
      category: 'climate',
      impact: '关注',
      time: '今日 13:00',
      summary: '低成本太阳能微气象站结合短临预报推送，帮助干旱敏感区提升灌溉效率并减少农作物极端天气损失。',
      bookmarked: false
    },
    {
      id: 'ev_8',
      title: '环太平洋海洋深潜科考队在马里亚纳海沟发现新型极端生物群落',
      location: '日本 · 东京 / 西太平洋',
      region: 'apac',
      lat: 35.68,
      lng: 139.69,
      category: 'geopolitics',
      impact: '中',
      time: '今日 14:05',
      summary: '联合科考航次采集到深海热液口高分辨率影像样本，为深海碳循环与地壳演化研究提供关键一手数据。',
      bookmarked: false
    }
  ];

  var CITY_PRESETS = [
    { name: '中国 · 北京', lat: 39.90, lng: 116.40, region: 'apac' },
    { name: '中国 · 上海', lat: 31.23, lng: 121.47, region: 'apac' },
    { name: '中国 · 深圳', lat: 22.54, lng: 114.06, region: 'apac' },
    { name: '日本 · 东京', lat: 35.68, lng: 139.69, region: 'apac' },
    { name: '新加坡',      lat: 1.35,  lng: 103.82, region: 'apac' },
    { name: '美国 · 旧金山', lat: 37.77, lng: -122.42, region: 'americas' },
    { name: '美国 · 纽约', lat: 40.71, lng: -74.00, region: 'americas' },
    { name: '英国 · 伦敦', lat: 51.51, lng: -0.13, region: 'europe' },
    { name: '法国 · 巴黎', lat: 48.85, lng: 2.35, region: 'europe' },
    { name: '瑞士 · 日内瓦', lat: 46.20, lng: 6.14, region: 'europe' },
    { name: '阿联酋 · 迪拜', lat: 25.20, lng: 55.27, region: 'mena' },
    { name: '巴西 · 圣保罗', lat: -23.55, lng: -46.63, region: 'americas' },
    { name: '澳大利亚 · 悉尼', lat: -33.87, lng: 151.21, region: 'apac' }
  ];

  function createDefaultEvents() {
    return DEFAULT_EVENTS.map(function (e) { return Object.assign({}, e); });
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

  // Shared High-Detail 3D Globe Renderer (used by both Full Stage & Cover Mini-Globe)
  function renderGlobeFrame(canvas, opts) {
    var info = sizeCanvas(canvas);
    if (!info) return [];
    var ctx = info.ctx, w = info.w, h = info.h;
    var dark = isDarkTheme();
    var mini = Boolean(opts.mini);

    ctx.clearRect(0, 0, w, h);

    var cx = w * 0.5;
    var cy = h * 0.5;
    var r = Math.min(w, h) * (mini ? 0.43 : 0.43);
    var rotLng = opts.rotLng;
    var rotLat = opts.rotLat;
    var pulsePhase = opts.pulsePhase || 0;
    var events = opts.events || [];
    var selectedId = opts.selectedId;
    var hoveredId = opts.hoveredId;

    // 1. Multi-layered Atmospheric Fresnel Halo
    var halo = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, r * 1.24);
    if (dark) {
      halo.addColorStop(0, 'rgba(66, 133, 244, 0.30)');
      halo.addColorStop(0.45, 'rgba(18, 181, 203, 0.12)');
      halo.addColorStop(0.75, 'rgba(52, 168, 83, 0.05)');
      halo.addColorStop(1, 'rgba(19, 19, 20, 0)');
    } else {
      halo.addColorStop(0, 'rgba(66, 133, 244, 0.24)');
      halo.addColorStop(0.5, 'rgba(18, 181, 203, 0.09)');
      halo.addColorStop(1, 'rgba(244, 247, 252, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Subtle Satellite Orbit Rings (non-mini)
    if (!mini) {
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.14)' : 'rgba(66, 133, 244, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.09, 0, Math.PI * 2);
      ctx.stroke();

      // Degree tick ring around equator outer bezel
      ctx.setLineDash([]);
      ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.22)' : 'rgba(66, 133, 244, 0.20)';
      for (var t = 0; t < 36; t++) {
        var ang = degToRad(t * 10);
        var tr1 = r * 1.03;
        var tr2 = t % 3 === 0 ? r * 1.07 : r * 1.05;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * tr1, cy + Math.sin(ang) * tr1);
        ctx.lineTo(cx + Math.cos(ang) * tr2, cy + Math.sin(ang) * tr2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Ocean Sphere with realistic 3D sunlight + limb darkening
    var oceanGrad = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.36, r * 0.06, cx, cy, r);
    if (dark) {
      oceanGrad.addColorStop(0, '#24436e');
      oceanGrad.addColorStop(0.45, '#152a48');
      oceanGrad.addColorStop(0.82, '#0d1a2e');
      oceanGrad.addColorStop(1, '#070e1a');
    } else {
      oceanGrad.addColorStop(0, '#f4f9ff');
      oceanGrad.addColorStop(0.45, '#d3e6fd');
      oceanGrad.addColorStop(0.84, '#a6cbf9');
      oceanGrad.addColorStop(1, '#7fb0f2');
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = oceanGrad;
    ctx.fill();
    ctx.clip();

    // 3. Fine 15° / 30° Graticule + Highlighted Equator
    var latStep = mini ? 30 : 15;
    var lonStep = mini ? 30 : 15;

    for (var lat = -75; lat <= 75; lat += latStep) {
      var isEq = lat === 0;
      ctx.strokeStyle = isEq
        ? (dark ? 'rgba(253, 214, 99, 0.24)' : 'rgba(249, 171, 0, 0.30)')
        : (dark ? 'rgba(138, 180, 248, 0.085)' : 'rgba(66, 133, 244, 0.12)');
      ctx.lineWidth = isEq ? 1.1 : 0.65;
      ctx.beginPath();
      var pen = false;
      for (var lng = -180; lng <= 180; lng += 5) {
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
        ? (dark ? 'rgba(138, 180, 248, 0.11)' : 'rgba(66, 133, 244, 0.14)')
        : (dark ? 'rgba(138, 180, 248, 0.05)' : 'rgba(66, 133, 244, 0.06)');
      ctx.lineWidth = lon % 30 === 0 ? 0.75 : 0.5;
      ctx.beginPath();
      var pen2 = false;
      for (var la = -84; la <= 84; la += 5) {
        var gp2 = project3DPoint(lon, la, rotLng, rotLat, cx, cy, r);
        if (gp2.z > 0) {
          if (!pen2) { ctx.moveTo(gp2.x, gp2.y); pen2 = true; }
          else ctx.lineTo(gp2.x, gp2.y);
        } else pen2 = false;
      }
      ctx.stroke();
    }

    // 4. High-Detail Shaded Continents
    var landGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    if (dark) {
      landGrad.addColorStop(0, 'rgba(67, 181, 108, 0.42)');
      landGrad.addColorStop(1, 'rgba(38, 128, 86, 0.28)');
    } else {
      landGrad.addColorStop(0, 'rgba(72, 186, 108, 0.42)');
      landGrad.addColorStop(1, 'rgba(30, 142, 62, 0.30)');
    }
    ctx.fillStyle = landGrad;
    ctx.strokeStyle = dark ? 'rgba(129, 201, 149, 0.72)' : 'rgba(19, 115, 51, 0.62)';
    ctx.lineWidth = mini ? 0.85 : 1.05;
    ctx.lineJoin = 'round';

    WORLD_POLYGONS.forEach(function (poly) {
      ctx.beginPath();
      var anyVis = false;
      var penDown = false;
      for (var i = 0; i < poly.length; i++) {
        var pt = project3DPoint(poly[i][0], poly[i][1], rotLng, rotLat, cx, cy, r);
        if (pt.z > -0.06) {
          anyVis = true;
          if (!penDown) { ctx.moveTo(pt.x, pt.y); penDown = true; }
          else ctx.lineTo(pt.x, pt.y);
        } else {
          penDown = false;
        }
      }
      if (anyVis) {
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    });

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
      ctx.strokeStyle = dark ? 'rgba(253, 214, 99, 0.36)' : 'rgba(66, 133, 244, 0.35)';
      ctx.lineWidth = mini ? 1 : 1.3;
      ctx.setLineDash([3, 4]);
      for (var k = 0; k < Math.min(3, visibleItems.length - 1); k++) {
        var a = visibleItems[k].p;
        var b = visibleItems[k + 1].p;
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

      // Elevated tip along surface normal
      var nx = (p.x - cx) / r;
      var ny = (p.y - cy) / r;
      var stemLen = mini ? 6 : (isSel || isHov ? 16 : 10);
      var tipX = p.x + nx * stemLen;
      var tipY = p.y + ny * stemLen;

      pins.push({ id: ev.id, x: tipX, y: tipY, baseX: p.x, baseY: p.y, ev: ev });

      // Base Pulse Ring
      var pulse = (pulsePhase + Math.abs(ev.lat) * 0.03) % 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3 + pulse * (mini ? 9 : (isSel ? 20 : 13)), 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0, (1 - pulse) * (isSel ? 0.9 : 0.6));
      ctx.lineWidth = isSel ? 2 : 1.3;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Base anchor dot + elevated stem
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

      // Glowing Pin Head
      var headR = mini ? (isHov ? 5 : 4) : (isSel || isHov ? 8.5 : 6.5);
      ctx.beginPath();
      ctx.arc(tipX, tipY, headR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = dark ? '#131314' : '#ffffff';
      ctx.stroke();

      if (!mini) {
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = dark ? '#131314' : '#ffffff';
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
          ctx.fillStyle = dark ? 'rgba(30, 31, 32, 0.94)' : 'rgba(255, 255, 255, 0.96)';
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          roundRect(ctx, lx, ly - 11, tw + 12, 21, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = dark ? '#e8eaed' : '#202124';
          ctx.fillText(lbl, lx + 6, ly + 3);
        }
      }
    });

    // Inner atmosphere limb gloss
    var gloss = ctx.createRadialGradient(cx - r * 0.42, cy - r * 0.42, r * 0.05, cx, cy, r);
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    gloss.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
    gloss.addColorStop(0.82, 'rgba(0, 0, 0, 0)');
    gloss.addColorStop(1, dark ? 'rgba(0, 0, 0, 0.36)' : 'rgba(25, 103, 210, 0.18)');
    ctx.fillStyle = gloss;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.restore();

    // Crisp rim outline
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.38)' : 'rgba(66, 133, 244, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    return pins;
  }

  /* ========================================================================
     Full Dual-Layer Viewport (Layer 1: 3D Globe -> Click Jumps to Layer 2: 2D Map!)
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

    var rotLng = -105;
    var rotLat = 22;
    var targetRotLng = null;
    var targetRotLat = null;
    var isDragging = false;
    var dragStartX = 0, dragStartY = 0, dragStartLng = 0, dragStartLat = 0;
    var autoRotate = true;
    var animFrame = null;
    var pulsePhase = 0;
    var visible = false;

    var globePins = [];
    var mapPins = [];

    function project2D(lng, lat, bounds, pad, innerW, innerH) {
      var x = pad.left + ((lng - bounds[0]) / (bounds[1] - bounds[0])) * innerW;
      var y = pad.top + ((bounds[3] - lat) / (bounds[3] - bounds[2])) * innerH;
      return { x: x, y: y };
    }

    function drawFlatMap() {
      var info = sizeCanvas(mapCanvas);
      if (!info) return;
      var ctx = info.ctx, w = info.w, h = info.h;
      var dark = isDarkTheme();

      ctx.clearRect(0, 0, w, h);

      var reg = REGIONS[region] || REGIONS.global;
      var bounds = reg.bounds;
      var pad = { top: 20, right: 20, bottom: 26, left: 38 };
      var innerW = w - pad.left - pad.right;
      var innerH = h - pad.top - pad.bottom;

      // Rich Ocean Depth Gradient
      var seaGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      if (dark) {
        seaGrad.addColorStop(0, '#0e1828');
        seaGrad.addColorStop(0.5, '#132238');
        seaGrad.addColorStop(1, '#0c1524');
      } else {
        seaGrad.addColorStop(0, '#dfeeff');
        seaGrad.addColorStop(0.5, '#ebf4ff');
        seaGrad.addColorStop(1, '#d8e9fe');
      }

      ctx.fillStyle = seaGrad;
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.fill();

      ctx.save();
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.clip();

      // Fine Coordinate Grid (15° global / 10° regional) + Equator & Tropics
      var step = region === 'global' ? 30 : 10;
      var minorStep = region === 'global' ? 15 : 5;

      ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.055)' : 'rgba(66, 133, 244, 0.075)';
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
        ctx.strokeStyle = dark ? 'rgba(253, 214, 99, 0.25)' : 'rgba(249, 171, 0, 0.35)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(eqL.x, eqL.y); ctx.lineTo(eqR.x, eqR.y); ctx.stroke();
        ctx.restore();
      }

      // Subtle Geographic Watermark Labels
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = dark ? 'rgba(138, 180, 248, 0.14)' : 'rgba(25, 103, 210, 0.15)';
      ctx.textAlign = 'center';
      OCEAN_LABELS.forEach(function (lbl) {
        if (lbl.lng >= bounds[0] && lbl.lng <= bounds[1] && lbl.lat >= bounds[2] && lbl.lat <= bounds[3]) {
          var lp = project2D(lbl.lng, lbl.lat, bounds, pad, innerW, innerH);
          ctx.fillText(lbl.name, lp.x, lp.y);
        }
      });
      ctx.textAlign = 'left';

      // High-Detail Continents with subtle elevation drop-shadow
      ctx.save();
      ctx.shadowColor = dark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(25, 103, 210, 0.16)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;

      var landFill = ctx.createLinearGradient(0, pad.top, 0, pad.top + innerH);
      if (dark) {
        landFill.addColorStop(0, '#274434');
        landFill.addColorStop(1, '#1d3227');
      } else {
        landFill.addColorStop(0, '#d8f0de');
        landFill.addColorStop(1, '#c3e6cc');
      }
      ctx.fillStyle = landFill;
      ctx.strokeStyle = dark ? '#6ec886' : '#2e9c4c';
      ctx.lineWidth = 1.1;
      ctx.lineJoin = 'round';

      WORLD_POLYGONS.forEach(function (poly) {
        ctx.beginPath();
        for (var i = 0; i < poly.length; i++) {
          var pt = project2D(poly[i][0], poly[i][1], bounds, pad, innerW, innerH);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();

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

      // Draw Coordinate Pins with smart collision avoidance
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
        ctx.strokeStyle = dark ? '#131314' : '#ffffff';
        ctx.stroke();

        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = dark ? '#131314' : '#ffffff';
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
          : (dark ? 'rgba(30, 31, 32, 0.90)' : 'rgba(255, 255, 255, 0.94)');
        ctx.strokeStyle = isSel ? color : (dark ? 'rgba(255,255,255,0.12)' : 'rgba(60,64,67,0.14)');
        ctx.lineWidth = 1;
        roundRect(ctx, lx - 5, ly - 12, boxW, boxH, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isSel
          ? (dark ? '#131314' : '#ffffff')
          : (dark ? '#e8eaed' : '#202124');
        ctx.fillText(shortLoc, lx, ly);
      });

      // Minimalist Compass Rose Badge (bottom-right inside map)
      var crX = pad.left + innerW - 26;
      var crY = pad.top + innerH - 26;
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.35)' : 'rgba(25, 103, 210, 0.35)';
      ctx.fillStyle = dark ? 'rgba(30, 31, 32, 0.72)' : 'rgba(255, 255, 255, 0.76)';
      ctx.beginPath(); ctx.arc(crX, crY, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ea4335';
      ctx.beginPath(); ctx.moveTo(crX, crY - 10); ctx.lineTo(crX - 3.5, crY); ctx.lineTo(crX + 3.5, crY); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark ? '#9aa0a6' : '#5f6368';
      ctx.beginPath(); ctx.moveTo(crX, crY + 10); ctx.lineTo(crX - 3.5, crY); ctx.lineTo(crX + 3.5, crY); ctx.closePath(); ctx.fill();
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = dark ? '#e8eaed' : '#202124';
      ctx.fillText('N', crX, crY - 17);
      ctx.restore();

      ctx.restore();

      // Axis Degree Ticks
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = dark ? '#9aa0a6' : '#5f6368';
      ctx.textAlign = 'center';
      for (var alon = Math.ceil(bounds[0] / step) * step; alon <= bounds[1]; alon += step) {
        var px = project2D(alon, bounds[2], bounds, pad, innerW, innerH).x;
        ctx.fillText(alon === 0 ? '0°' : (alon > 0 ? alon + '°E' : Math.abs(alon) + '°W'), px, h - 8);
      }
      ctx.textAlign = 'right';
      for (var alat = Math.ceil(bounds[2] / step) * step; alat <= bounds[3]; alat += step) {
        var py = project2D(bounds[0], alat, bounds, pad, innerW, innerH).y;
        ctx.fillText(alat === 0 ? '0°' : (alat > 0 ? alat + '°N' : Math.abs(alat) + '°S'), pad.left - 6, py + 3);
      }
      ctx.textAlign = 'left';

      ctx.strokeStyle = dark ? 'rgba(138, 180, 248, 0.25)' : 'rgba(66, 133, 244, 0.25)';
      ctx.lineWidth = 1.2;
      roundRect(ctx, pad.left, pad.top, innerW, innerH, 12);
      ctx.stroke();
    }

    function tick() {
      if (!visible) { animFrame = null; return; }
      pulsePhase = (pulsePhase + 0.012) % 1;

      if (layer === 'globe') {
        if (targetRotLng !== null && targetRotLat !== null && !isDragging) {
          var diffLng = ((targetRotLng - rotLng + 540) % 360) - 180;
          var diffLat = targetRotLat - rotLat;
          rotLng += diffLng * 0.1;
          rotLat += diffLat * 0.1;
          if (Math.abs(diffLng) < 0.3 && Math.abs(diffLat) < 0.3) {
            targetRotLng = null; targetRotLat = null;
          }
        } else if (autoRotate && !isDragging && !hoveredId) {
          rotLng = (rotLng + 0.14) % 360;
        }
        globePins = renderGlobeFrame(globeCanvas, {
          rotLng: rotLng,
          rotLat: rotLat,
          pulsePhase: pulsePhase,
          events: events,
          selectedId: selectedId,
          hoveredId: hoveredId,
          mini: false
        });
      } else {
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

    // Globe Drag & Click-to-2D-Map Drilldown!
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
        rotLng = dragStartLng + (e.clientX - dragStartX) * 0.42;
        rotLat = Math.max(-60, Math.min(60, dragStartLat + (e.clientY - dragStartY) * 0.35));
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
          // Clicking an event on the 3D Globe immediately jumps into the 2D Flat Map focused on that event!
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

    // Flat Map Hover & Click (focuses region + selects event)
    mapCanvas.addEventListener('pointermove', function (e) {
      var rect = mapCanvas.getBoundingClientRect();
      var hit = findNearestPin(mapPins, e.clientX - rect.left, e.clientY - rect.top, 20);
      hoveredId = hit ? hit.id : null;
      mapCanvas.style.cursor = hit ? 'pointer' : 'default';
      updateTooltip(hit, e.clientX, e.clientY, mapCanvas.parentElement);
    });

    mapCanvas.addEventListener('pointerdown', function (e) {
      var rect = mapCanvas.getBoundingClientRect();
      var hit = findNearestPin(mapPins, e.clientX - rect.left, e.clientY - rect.top, 20);
      if (hit) {
        selectedId = hit.id;
        if (region === 'global' && hit.ev.region && REGIONS[hit.ev.region]) {
          setRegion(hit.ev.region);
        }
        onSelectEvent(hit.ev);
        ensureRunning();
      }
    });

    mapCanvas.addEventListener('pointerleave', function () {
      hoveredId = null;
      if (tooltipEl) tooltipEl.classList.add('hidden');
    });

    function setLayer(nextLayer) {
      layer = nextLayer === 'map' ? 'map' : 'globe';
      globeCanvas.classList.toggle('hidden', layer !== 'globe');
      mapCanvas.classList.toggle('hidden', layer !== 'map');
      if (tooltipEl) tooltipEl.classList.add('hidden');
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
      onRegionChange(region);
      ensureRunning();
    }

    function jumpTo2DForEvent(ev) {
      if (!ev) return;
      selectedId = ev.id;
      var targetRegion = (ev.region && REGIONS[ev.region]) ? ev.region : 'global';
      region = targetRegion;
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
        rotLat: 20,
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
    createViewport: createViewport,
    createMiniGlobe: createMiniGlobe,
    getCategoryColor: getCategoryColor
  };
})();
