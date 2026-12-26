/* ==========================================================================
   AETHER HUB // Real-Time Weather & Rich Detail Engine (Client)
   - Device GPS / Native Location only (no IP-based geolocation)
   - Offline China 3,577+ cities/counties/districts index + GPS reverse match
   - Fetches from Cloudflare Edge /api/weather + direct Open-Meteo fallback
   - 24h SVG temperature curve, Sun Arc SVG, Wind Compass, AQI, UV & 6 Life Advisories
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var CACHE_KEY = 'aether_weather_cache_v3';
  var GPS_CACHE_KEY = 'aether_weather_gps_v1';
  var WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  var HOT_CITIES = [
    { name: '北京', admin: '北京市', country: '中国', lat: 39.9042, lon: 116.4074 },
    { name: '上海', admin: '上海市', country: '中国', lat: 31.2304, lon: 121.4737 },
    { name: '广州', admin: '广东省', country: '中国', lat: 23.1291, lon: 113.2644 },
    { name: '深圳', admin: '广东省', country: '中国', lat: 22.5431, lon: 114.0579 },
    { name: '杭州', admin: '浙江省', country: '中国', lat: 30.2741, lon: 120.1551 },
    { name: '成都', admin: '四川省', country: '中国', lat: 30.5728, lon: 104.0668 },
    { name: '武汉', admin: '湖北省', country: '中国', lat: 30.5928, lon: 114.3055 },
    { name: '西安', admin: '陕西省', country: '中国', lat: 34.3416, lon: 108.9398 },
    { name: '南京', admin: '江苏省', country: '中国', lat: 32.0603, lon: 118.7969 },
    { name: '重庆', admin: '重庆市', country: '中国', lat: 29.5630, lon: 106.5516 },
    { name: '香港', admin: '香港', country: '中国', lat: 22.3193, lon: 114.1694 },
    { name: '东京', admin: '东京都', country: '日本', lat: 35.6762, lon: 139.6503 }
  ];

  function decodeWmo(code, isDay) {
    var c = Number(code) || 0;
    var day = isDay === 0 ? false : true;
    if (c === 0) return { label: '晴', icon: day ? '☀️' : '🌙', kind: 'clear' };
    if (c === 1) return { label: '晴间多云', icon: day ? '🌤️' : '🌙', kind: 'clear' };
    if (c === 2) return { label: '多云', icon: '⛅', kind: 'cloudy' };
    if (c === 3) return { label: '阴', icon: '☁️', kind: 'cloudy' };
    if (c === 45 || c === 48) return { label: '雾', icon: '🌫️', kind: 'fog' };
    if (c >= 51 && c <= 57) return { label: '毛毛雨', icon: '🌦️', kind: 'rain' };
    if (c === 61 || c === 80) return { label: '小雨', icon: '🌦️', kind: 'rain' };
    if (c === 63 || c === 81) return { label: '中雨', icon: '🌧️', kind: 'rain' };
    if (c === 65 || c === 82 || c === 66 || c === 67) return { label: '大雨', icon: '🌧️', kind: 'rain' };
    if (c >= 71 && c <= 77) return { label: '降雪', icon: '❄️', kind: 'snow' };
    if (c === 85 || c === 86) return { label: '阵雪', icon: '🌨️', kind: 'snow' };
    if (c >= 95) return { label: '雷阵雨', icon: '⛈️', kind: 'storm' };
    return { label: '多云', icon: '⛅', kind: 'cloudy' };
  }

  function isRainyCode(code) {
    var c = Number(code) || 0;
    return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  }

  function isSnowyCode(code) {
    var c = Number(code) || 0;
    return (c >= 71 && c <= 77) || c === 85 || c === 86;
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function parseDateLabel(dateStr, idx) {
    var parts = String(dateStr || '').split('-');
    var d = new Date(Number(parts[0]), (Number(parts[1]) || 1) - 1, Number(parts[2]) || 1, 12, 0, 0);
    var md = (d.getMonth() + 1) + '/' + d.getDate();
    var wk = WEEKDAYS_ZH[d.getDay()] || '';
    if (idx === 0) return { primary: '今天', sub: md };
    if (idx === 1) return { primary: '明天', sub: md };
    if (idx === 7) return { primary: '一周后', sub: md + ' ' + wk };
    return { primary: wk, sub: md };
  }

  // Wind direction (degrees -> Chinese 8-point compass) + Beaufort scale
  function describeWind(speedKmh, deg) {
    var d = ((Number(deg) || 0) % 360 + 360) % 360;
    var dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
    var dirName = dirs[Math.round(d / 45) % 8];
    var s = Number(speedKmh) || 0;
    var level = 0, desc = '无风';
    if (s < 1) { level = 0; desc = '无风'; }
    else if (s <= 5) { level = 1; desc = '软风'; }
    else if (s <= 11) { level = 2; desc = '轻风'; }
    else if (s <= 19) { level = 3; desc = '微风'; }
    else if (s <= 28) { level = 4; desc = '和风'; }
    else if (s <= 38) { level = 5; desc = '清风'; }
    else if (s <= 49) { level = 6; desc = '强风'; }
    else if (s <= 61) { level = 7; desc = '疾风'; }
    else { level = 8; desc = '大风'; }
    return {
      deg: Math.round(d),
      dirName: dirName,
      level: level,
      levelLabel: level + '级 ' + desc,
      speedKmh: Math.round(s)
    };
  }

  function describeAqi(aq) {
    if (!aq || typeof aq.aqi !== 'number') {
      return { available: false, aqi: '--', label: '暂无监测', badge: 'muted', pct: 0, advice: '当前区域空气监测暂未返回，稍后刷新可重试。', pm25: '--', pm10: '--', o3: '--', no2: '--' };
    }
    var v = Math.max(0, Math.round(aq.aqi));
    var label = '优', badge = 'good', advice = '空气清新洁净，非常适合户外运动与开窗通风。';
    if (v <= 50) { label = '优'; badge = 'good'; advice = '空气清新洁净，非常适合户外运动与开窗通风。'; }
    else if (v <= 100) { label = '良'; badge = 'mod'; advice = '空气质量良好，正常活动无碍，极少数敏感人群适度减少剧烈运动。'; }
    else if (v <= 150) { label = '轻度污染'; badge = 'warn'; advice = '易感人群建议减少长时间户外高强度运动，外出可佩戴口罩。'; }
    else if (v <= 200) { label = '中度污染'; badge = 'poor'; advice = '建议减少户外活动并关闭迎风窗户，外出佩戴防护口罩。'; }
    else { label = '重度污染'; badge = 'bad'; advice = '尽量留在室内并开启空气净化器，避免户外停留。'; }
    return {
      available: true,
      aqi: v,
      label: label,
      badge: badge,
      pct: Math.min(100, Math.round((v / 250) * 100)),
      advice: advice,
      pm25: aq.pm25,
      pm10: aq.pm10,
      o3: aq.o3,
      no2: aq.no2
    };
  }

  function describeUv(uv) {
    var v = Math.max(0, Number(uv) || 0);
    var label = '弱', badge = 'good', advice = '紫外线较弱，无需特别防晒。';
    if (v < 3) { label = '弱'; badge = 'good'; advice = '紫外线较弱，日常通勤无需特别防晒。'; }
    else if (v < 6) { label = '中等'; badge = 'mod'; advice = '午间户外建议涂抹 SPF15+ 防晒霜或佩戴遮阳帽。'; }
    else if (v < 8) { label = '强'; badge = 'warn'; advice = '10:00–16:00 避免暴晒，建议 SPF30+ 防晒与墨镜。'; }
    else if (v < 11) { label = '很强'; badge = 'poor'; advice = '日照强烈，务必做好物理遮阳与高倍防晒。'; }
    else { label = '极强'; badge = 'bad'; advice = '紫外线极强，尽量减少正午户外暴露。'; }
    return {
      value: Math.round(v * 10) / 10,
      label: label,
      badge: badge,
      pct: Math.min(100, Math.round((v / 11) * 100)),
      advice: advice
    };
  }

  function parseMinFromHHMM(str) {
    var parts = String(str || '').split(':');
    if (parts.length < 2) return null;
    var h = Number(parts[0]), m = Number(parts[1]);
    if (isNaN(h) || isNaN(m)) return null;
    return h * 60 + m;
  }

  function buildSunArcSvg(sunrise, sunset, curTimeStr) {
    var sr = parseMinFromHHMM(sunrise) || 390; // 06:30
    var ss = parseMinFromHHMM(sunset) || 1050; // 17:30
    var dur = Math.max(60, ss - sr);
    var durH = Math.floor(dur / 60);
    var durM = dur % 60;

    var nowM = null;
    if (curTimeStr && String(curTimeStr).indexOf('T') >= 0) {
      nowM = parseMinFromHHMM(String(curTimeStr).split('T')[1].slice(0, 5));
    }
    if (nowM === null) {
      var nd = new Date();
      nowM = nd.getHours() * 60 + nd.getMinutes();
    }

    var progress = (nowM - sr) / dur;
    var isDaytime = progress >= 0 && progress <= 1;
    var t = Math.max(0, Math.min(1, progress));

    // Quadratic Bezier arc from (24, 72) via control (130, -14) to (236, 72)
    var x0 = 24, y0 = 72, cx = 130, cy = -14, x1 = 236, y1 = 72;
    var sunX = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    var sunY = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;

    var statusText = isDaytime
      ? ('昼长 ' + durH + '小时' + durM + '分 · 已日照 ' + Math.round(t * 100) + '%')
      : ('昼长 ' + durH + '小时' + durM + '分 · 当前夜间');

    var svg =
      '<svg class="wx-sun-svg" viewBox="0 0 260 90" role="img" aria-label="日出日落轨迹">' +
        '<line class="wx-sun-horizon" x1="12" y1="72" x2="248" y2="72" />' +
        '<path class="wx-sun-track" d="M 24 72 Q 130 -14 236 72" fill="none" />' +
        '<circle class="wx-sun-end" cx="24" cy="72" r="3.2" />' +
        '<circle class="wx-sun-end" cx="236" cy="72" r="3.2" />' +
        (isDaytime
          ? '<circle class="wx-sun-glow" cx="' + sunX.toFixed(1) + '" cy="' + sunY.toFixed(1) + '" r="10" />' +
            '<circle class="wx-sun-dot" cx="' + sunX.toFixed(1) + '" cy="' + sunY.toFixed(1) + '" r="5" />'
          : '<circle class="wx-sun-night" cx="' + (progress < 0 ? 24 : 236) + '" cy="72" r="4.5" />') +
        '<text class="wx-sun-lbl" x="24" y="86" text-anchor="middle">日出 ' + (sunrise || '06:30') + '</text>' +
        '<text class="wx-sun-lbl" x="236" y="86" text-anchor="middle">日落 ' + (sunset || '17:30') + '</text>' +
      '</svg>';

    return { svg: svg, durationText: statusText };
  }

  function generateLifeAdvice(data) {
    var cur = data.current || {};
    var today = data.today || (data.daily && data.daily[0]) || {};
    var daily = Array.isArray(data.daily) ? data.daily : [];
    var feels = Number(cur.feelsLike !== undefined ? cur.feelsLike : cur.temp) || 15;
    var swing = Math.round((Number(today.high) || feels) - (Number(today.low) || feels));
    var wind = describeWind(cur.windSpeed, cur.windDir);
    var aq = describeAqi(data.airQuality);
    var uv = describeUv(today.uvMax || cur.uvIndex || 0);
    var rainProb = Number(today.precipProb) || 0;
    var rainyNow = isRainyCode(today.code) || isRainyCode(cur.code);
    var snowyNow = isSnowyCode(today.code) || isSnowyCode(cur.code);

    // 1. Dressing
    var clothLevel = '舒适', clothColor = 'blue', clothText = '';
    if (feels <= 4) { clothLevel = '寒冷保暖'; clothColor = 'blue'; clothText = '气温偏低，建议羽绒服/厚棉服+围巾，早晚注意防寒。'; }
    else if (feels <= 12) { clothLevel = '微冷添衣'; clothColor = 'blue'; clothText = '建议毛衣/卫衣外搭风衣或夹克' + (swing >= 9 ? '，昼夜温差达 ' + swing + '°C 宜洋葱式叠穿。' : '，保暖轻便。'); }
    else if (feels <= 20) { clothLevel = '春秋舒适'; clothColor = 'green'; clothText = '薄外套、针织衫或长袖衬衫最合适' + (swing >= 9 ? '，晚间降温注意备件外搭。' : '，体感怡人。'); }
    else if (feels <= 27) { clothLevel = '清爽轻薄'; clothColor = 'yellow'; clothText = '短袖、薄长裤等透气衣物为主，室内空调房可备薄开衫。'; }
    else { clothLevel = '防暑清凉'; clothColor = 'red'; clothText = '天气炎热，优选浅色速干轻薄着装并注意及时补水。'; }

    // 2. Umbrella / Commute
    var umbLevel = '无需带伞', umbColor = 'green', umbText = '今日降水概率较低（' + Math.round(rainProb) + '%），正常轻装出行即可。';
    if (snowyNow) { umbLevel = '防雪防滑'; umbColor = 'blue'; umbText = '预计有降雪，外出请穿防滑鞋并预留通勤余量。'; }
    else if (rainyNow || rainProb >= 55) { umbLevel = '记得带伞'; umbColor = 'red'; umbText = '今日降水概率 ' + Math.round(rainProb) + '%，建议随身携带雨具并注意路面湿滑。'; }
    else if (rainProb >= 30) { umbLevel = '备折叠伞'; umbColor = 'yellow'; umbText = '局地偶有小雨可能（' + Math.round(rainProb) + '%），包里放把轻便伞更稳妥。'; }

    // 3. UV Protection
    var uvColor = uv.badge === 'good' ? 'green' : (uv.badge === 'mod' ? 'yellow' : 'red');

    // 4. Outdoor Sport
    var sportLevel = '适宜运动', sportColor = 'green', sportText = '温湿度与空气条件良好，适合跑步、骑行或晚间散步。';
    if (aq.available && aq.aqi > 150) { sportLevel = '改至室内'; sportColor = 'red'; sportText = '空气污染较重（AQI ' + aq.aqi + '），建议改在室内拉伸或力量训练。'; }
    else if (rainyNow || snowyNow || rainProb >= 60) { sportLevel = '室内锻炼'; sportColor = 'yellow'; sportText = '户外有降水影响，推荐室内有氧或核心训练。'; }
    else if (wind.level >= 6 || feels < 0 || feels > 33) { sportLevel = '注意强度'; sportColor = 'yellow'; sportText = '户外风大或温度偏极端，运动请做好热身并缩短单次暴露时间。'; }

    // 5. Car Wash (checks today + next 2 days)
    var next3Rain = daily.slice(0, 3).some(function (d) { return isRainyCode(d.code) || isSnowyCode(d.code) || (d.precipProb || 0) >= 50; });
    var carLevel = next3Rain ? '暂缓洗车' : '适宜洗车';
    var carColor = next3Rain ? 'yellow' : 'green';
    var carText = next3Rain ? '未来 3 天内有降水预报，洗车后易沾泥水，建议雨过后再洗。' : '未来 3 天基本无雨，洗车后车身可保持较长时间洁净。';

    // 6. Comfort & Ventilation
    var hum = Number(cur.humidity) || 50;
    var ventLevel = '适宜通风', ventColor = 'teal', ventText = '';
    if (aq.available && aq.aqi > 120) { ventLevel = '少开窗'; ventColor = 'red'; ventText = '室外颗粒物偏高，建议关闭门窗并开启空气净化。'; }
    else if (hum >= 80) { ventLevel = '偏湿防潮'; ventColor = 'blue'; ventText = '湿度 ' + hum + '% 偏潮湿，午间短时通风或适当除湿更舒适。'; }
    else if (hum <= 30) { ventLevel = '偏干补水'; ventColor = 'yellow'; ventText = '湿度仅 ' + hum + '% 较干燥，注意多喝水、室内可开启加湿。'; }
    else { ventLevel = '舒适通风'; ventColor = 'green'; ventText = '湿度 ' + hum + '% 适宜，' + wind.dirName + ' ' + wind.levelLabel + '，非常适合开窗换气。'; }

    return [
      { icon: '👕', title: '穿衣建议', badge: clothLevel, color: clothColor, text: clothText },
      { icon: '☂️', title: '出行带伞', badge: umbLevel, color: umbColor, text: umbText },
      { icon: '🕶️', title: '紫外线防晒', badge: uv.label + ' (UV ' + uv.value + ')', color: uvColor, text: uv.advice },
      { icon: '🏃', title: '户外运动', badge: sportLevel, color: sportColor, text: sportText },
      { icon: '🚗', title: '洗车指数', badge: carLevel, color: carColor, text: carText },
      { icon: '🪟', title: '舒适与通风', badge: ventLevel, color: ventColor, text: ventText }
    ];
  }

  function buildFallbackData() {
    var now = new Date();
    var baseDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    var toKey = function (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
    var curve = [10, 9.6, 9.2, 8.9, 8.8, 9.1, 9.8, 11.0, 12.6, 14.3, 15.8, 17.0, 17.8, 18.2, 18.0, 17.3, 16.2, 15.0, 13.8, 12.9, 12.2, 11.6, 11.0, 10.5];
    var curH = now.getHours();
    var todayKeyStr = toKey(now);
    var tomorrowKeyStr = toKey(new Date(baseDate.getTime() + 86400000));
    var hourly = [];
    for (var step = 0; step <= 24; step++) {
      var hh = (curH + step) % 24;
      var isTom = (curH + step) >= 24;
      var uv = (hh >= 8 && hh <= 16) ? Math.round(Math.sin(((hh - 7) / 10) * Math.PI) * 5 * 10) / 10 : 0;
      hourly.push({
        hour: hh,
        date: isTom ? tomorrowKeyStr : todayKeyStr,
        isTomorrow: isTom,
        offset: step,
        time: pad2(hh) + ':00',
        temp: curve[hh],
        code: (hh >= 12 && hh <= 16) ? 1 : 2,
        precipProb: 10,
        uv: uv,
        windSpeed: 12
      });
    }
    var dailyOffsets = [
      { high: 18, low: 9, code: 1, precipProb: 10, windMax: 15, windDir: 315, uvMax: 4.8, sunrise: '06:34', sunset: '16:53' },
      { high: 19, low: 10, code: 0, precipProb: 5, windMax: 12, windDir: 290, uvMax: 5.2, sunrise: '06:35', sunset: '16:53' },
      { high: 17, low: 11, code: 2, precipProb: 20, windMax: 16, windDir: 45, uvMax: 3.6, sunrise: '06:36', sunset: '16:53' },
      { high: 15, low: 9, code: 61, precipProb: 65, windMax: 19, windDir: 20, uvMax: 2.1, sunrise: '06:37', sunset: '16:53' },
      { high: 14, low: 7, code: 2, precipProb: 15, windMax: 16, windDir: 330, uvMax: 3.9, sunrise: '06:38', sunset: '16:53' },
      { high: 16, low: 8, code: 0, precipProb: 5, windMax: 12, windDir: 300, uvMax: 4.9, sunrise: '06:39', sunset: '16:53' },
      { high: 17, low: 9, code: 1, precipProb: 10, windMax: 11, windDir: 180, uvMax: 4.6, sunrise: '06:40', sunset: '16:53' },
      { high: 18, low: 10, code: 2, precipProb: 15, windMax: 13, windDir: 135, uvMax: 4.2, sunrise: '06:41', sunset: '16:53' }
    ];
    var daily = dailyOffsets.map(function (row, idx) {
      var d = new Date(baseDate.getTime() + idx * 86400000);
      return Object.assign({ date: toKey(d) }, row);
    });
    return {
      ok: true,
      live: false,
      updatedAt: 0,
      source: 'reference',
      location: { name: '上海', admin: '上海市', country: '中国', lat: 31.2304, lon: 121.4737, auto: true },
      current: {
        temp: curve[curH] || 15,
        feelsLike: (curve[curH] || 15) - 1,
        humidity: 58,
        windSpeed: 12,
        windDir: 315,
        pressure: 1018,
        cloudCover: 35,
        uvIndex: hourly[0] ? hourly[0].uv : 2,
        code: 1,
        isDay: (curH >= 6 && curH < 18) ? 1 : 0,
        time: toKey(now) + 'T' + pad2(curH) + ':' + pad2(now.getMinutes())
      },
      today: daily[0],
      airQuality: { aqi: 42, pm25: 14.5, pm10: 28.0, o3: 62, no2: 18 },
      hourly: hourly,
      daily: daily
    };
  }

  var state = {
    data: buildFallbackData(),
    loading: false,
    locStatus: 'idle', // idle | locating | located | denied | disabled | error
    locMessage: ''
  };

  (function hydrateCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.current && Array.isArray(parsed.hourly) && Array.isArray(parsed.daily) && parsed.daily.length >= 7) {
        parsed.live = false;
        state.data = parsed;
      }
    } catch (e) {}
  })();

  function saveCache(payload) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function loadGpsCache() {
    try {
      var raw = localStorage.getItem(GPS_CACHE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) {
        return p;
      }
    } catch (e) {}
    return null;
  }

  function saveGpsCache(loc) {
    try {
      if (!loc || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lon))) return;
      localStorage.setItem(GPS_CACHE_KEY, JSON.stringify({
        name: loc.name || '当前位置',
        admin: loc.admin || '',
        country: loc.country || '',
        lat: Number(loc.lat),
        lon: Number(loc.lon),
        ts: Date.now()
      }));
    } catch (e) {}
  }

  function resolveCoordToCity(coords) {
    var lat = Number(coords.lat);
    var lon = Number(coords.lon);
    var cn = window.Aether && window.Aether.CnCities;
    if (cn && typeof cn.findNearest === 'function') {
      var near = cn.findNearest(lat, lon);
      if (near) {
        // Prefer native district name if it's Chinese and within China, otherwise use CnCities nearest district/city
        var nativeName = String(coords.name || '').trim();
        var useNative = nativeName && /[\u4e00-\u9fa5]/.test(nativeName) && near.distKm > 18;
        return Promise.resolve({
          name: useNative ? nativeName : near.name,
          admin: near.admin || coords.admin || '',
          country: near.country || '中国',
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          auto: true,
          locSource: coords.provider || 'gps'
        });
      }
    }

    if (coords.name) {
      return Promise.resolve({
        name: String(coords.name).trim(),
        admin: String(coords.admin || '').trim(),
        country: String(coords.country || '').trim(),
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        auto: true,
        locSource: coords.provider || 'gps'
      });
    }

    // Overseas keyless reverse geocoding fallback (still purely based on device GPS coords, never IP)
    return fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + encodeURIComponent(String(lat)) + '&longitude=' + encodeURIComponent(String(lon)) + '&localityLanguage=zh')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var name = (d && (d.locality || d.city || d.principalSubdivision)) || '当前位置';
        var admin = (d && d.principalSubdivision && d.principalSubdivision !== name) ? d.principalSubdivision : '';
        var country = (d && d.countryName) || '';
        return {
          name: name,
          admin: admin,
          country: country,
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          auto: true,
          locSource: coords.provider || 'gps'
        };
      })
      .catch(function () {
        return {
          name: '当前位置',
          admin: lat.toFixed(2) + '°, ' + lon.toFixed(2) + '°',
          country: '',
          lat: Number(lat.toFixed(4)),
          lon: Number(lon.toFixed(4)),
          auto: true,
          locSource: coords.provider || 'gps'
        };
      });
  }

  function requestBrowserGeolocation(highAccuracy, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (!navigator || !navigator.geolocation || typeof navigator.geolocation.getCurrentPosition !== 'function') {
        reject({ code: 'UNAVAILABLE', message: '当前环境不支持设备定位' });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        function (pos) {
          if (!pos || !pos.coords) {
            reject({ code: 'UNAVAILABLE', message: '未获取到定位坐标' });
            return;
          }
          resolve({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy || 0,
            provider: 'browser-gps'
          });
        },
        function (err) {
          var code = 'ERROR';
          var msg = '获取手机定位失败';
          if (err && err.code === 1) {
            code = 'PERMISSION_DENIED';
            msg = '定位权限被拒绝，请在手机设置中允许位置权限或手动选择城市';
          } else if (err && err.code === 2) {
            code = 'LOCATION_DISABLED';
            msg = '无法获取定位信号，请开启手机定位服务（GPS）';
          } else if (err && err.code === 3) {
            code = 'TIMEOUT';
            msg = '定位超时，请检查定位开关或在窗边重试';
          }
          reject({ code: code, message: msg });
        },
        {
          enableHighAccuracy: Boolean(highAccuracy),
          timeout: timeoutMs || 10000,
          maximumAge: highAccuracy ? 0 : 180000
        }
      );
    });
  }

  function getDeviceLocation(options) {
    options = options || {};
    state.locStatus = 'locating';
    state.locMessage = '正在获取手机定位...';

    var rawPromise;
    if (typeof window.__aetherGetDeviceLocation === 'function') {
      rawPromise = Promise.resolve().then(function () {
        return window.__aetherGetDeviceLocation({
          forceFresh: Boolean(options.forceGps),
          timeoutMs: options.timeoutMs || 12000
        });
      });
    } else {
      rawPromise = requestBrowserGeolocation(Boolean(options.forceGps), options.timeoutMs || 10000)
        .catch(function (err) {
          if (err && err.code === 'TIMEOUT' && options.forceGps) {
            return requestBrowserGeolocation(false, 8000);
          }
          throw err;
        });
    }

    return rawPromise.then(function (coords) {
      if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lon))) {
        throw { code: 'UNAVAILABLE', message: '定位坐标无效' };
      }
      return resolveCoordToCity(coords).then(function (resolved) {
        state.locStatus = 'located';
        state.locMessage = '';
        saveGpsCache(resolved);
        return resolved;
      });
    }).catch(function (err) {
      var code = (err && err.code) || 'ERROR';
      var msg = (err && err.message) || '无法获取手机定位';

      // If temporary timeout/unavailable (NOT permission denied), fall back to recent GPS cache (within 24h) — never IP!
      if (code !== 'PERMISSION_DENIED' && !options.forceGps) {
        var cachedGps = loadGpsCache();
        if (cachedGps && (Date.now() - (cachedGps.ts || 0) < 24 * 3600 * 1000)) {
          state.locStatus = 'located';
          state.locMessage = '使用最近一次手机定位';
          return {
            name: cachedGps.name,
            admin: cachedGps.admin,
            country: cachedGps.country,
            lat: cachedGps.lat,
            lon: cachedGps.lon,
            auto: true,
            locSource: 'gps-cache'
          };
        }
      }

      if (code === 'PERMISSION_DENIED') state.locStatus = 'denied';
      else if (code === 'LOCATION_DISABLED') state.locStatus = 'disabled';
      else state.locStatus = 'error';
      state.locMessage = msg;
      throw { code: code, message: msg };
    });
  }

  function extractHHMM(s) {
    if (!s) return '';
    var i = String(s).indexOf('T');
    return i >= 0 ? String(s).slice(i + 1, i + 6) : String(s).slice(0, 5);
  }

  function normalizeDirectOpenMeteo(raw, aqRaw, loc) {
    var cur = raw.current || {};
    var h = raw.hourly || {};
    var d = raw.daily || {};
    var todayStr = (cur.time && String(cur.time).slice(0, 10)) || (d.time && d.time[0]) || '';
    var curPrefix = (cur.time && String(cur.time).length >= 13) ? String(cur.time).slice(0, 13) : '';
    var hTimes = h.time || [];
    var startIdx = 0;
    if (curPrefix) {
      var exactIdx = hTimes.findIndex(function (x) { return String(x).indexOf(curPrefix) === 0; });
      if (exactIdx >= 0) startIdx = exactIdx;
      else {
        var nextIdx = hTimes.findIndex(function (x) { return String(x) >= curPrefix; });
        if (nextIdx >= 0) startIdx = nextIdx;
      }
    }
    var hourly = [];
    var endIdx = Math.min(hTimes.length, startIdx + 25);
    for (var i = startIdx; i < endIdx; i++) {
      var t = String(hTimes[i] || '');
      var datePart = t.slice(0, 10);
      var hh = Number(t.slice(11, 13)) || 0;
      hourly.push({
        hour: hh,
        date: datePart,
        isTomorrow: Boolean(todayStr && datePart && datePart !== todayStr),
        offset: i - startIdx,
        time: pad2(hh) + ':00',
        temp: Number(h.temperature_2m[i]),
        code: Number(h.weather_code[i]) || 0,
        precipProb: Number(h.precipitation_probability[i]) || 0,
        uv: Math.round((Number((h.uv_index || [])[i]) || 0) * 10) / 10,
        windSpeed: Math.round(Number((h.wind_speed_10m || [])[i]) || 0)
      });
    }
    var daily = (d.time || []).map(function (date, idx) {
      return {
        date: date,
        high: Math.round(Number(d.temperature_2m_max[idx]) * 10) / 10,
        low: Math.round(Number(d.temperature_2m_min[idx]) * 10) / 10,
        code: Number(d.weather_code[idx]) || 0,
        precipProb: Number(d.precipitation_probability_max[idx]) || 0,
        windMax: Math.round(Number(d.wind_speed_10m_max[idx]) || 0),
        windDir: Math.round(Number((d.wind_direction_10m_dominant || [])[idx]) || 0),
        uvMax: Math.round((Number((d.uv_index_max || [])[idx]) || 0) * 10) / 10,
        sunrise: extractHHMM((d.sunrise || [])[idx]) || '06:30',
        sunset: extractHHMM((d.sunset || [])[idx]) || '17:30'
      };
    });
    var aq = null;
    if (aqRaw && aqRaw.current && aqRaw.current.us_aqi !== undefined) {
      aq = {
        aqi: Math.round(Number(aqRaw.current.us_aqi) || 0),
        pm25: Math.round((Number(aqRaw.current.pm2_5) || 0) * 10) / 10,
        pm10: Math.round((Number(aqRaw.current.pm10) || 0) * 10) / 10,
        o3: Math.round(Number(aqRaw.current.ozone) || 0),
        no2: Math.round(Number(aqRaw.current.nitrogen_dioxide) || 0)
      };
    }
    return {
      ok: true,
      live: true,
      updatedAt: Date.now(),
      source: 'open-meteo-direct',
      location: loc,
      current: {
        temp: Math.round(Number(cur.temperature_2m) * 10) / 10,
        feelsLike: Math.round(Number(cur.apparent_temperature) * 10) / 10,
        humidity: Math.round(Number(cur.relative_humidity_2m) || 0),
        windSpeed: Math.round(Number(cur.wind_speed_10m) || 0),
        windDir: Math.round(Number(cur.wind_direction_10m) || 0),
        pressure: Math.round(Number(cur.surface_pressure) || 1013),
        cloudCover: Math.round(Number(cur.cloud_cover) || 0),
        uvIndex: (daily[0] && cur.is_day !== 0) ? Math.round(daily[0].uvMax * 0.6 * 10) / 10 : 0,
        code: Number(cur.weather_code) || 0,
        isDay: cur.is_day === 0 ? 0 : 1,
        time: cur.time || ''
      },
      today: daily[0],
      airQuality: aq,
      hourly: hourly,
      daily: daily
    };
  }

  function fetchDirectFallback(targetLoc) {
    if (!targetLoc || !Number.isFinite(Number(targetLoc.lat)) || !Number.isFinite(Number(targetLoc.lon))) {
      return Promise.reject({ code: 'LOCATION_REQUIRED', message: '请开启手机定位或手动选择城市' });
    }
    var loc = {
      name: targetLoc.name || '当前位置',
      admin: targetLoc.admin || '',
      country: targetLoc.country || '',
      lat: Number(targetLoc.lat),
      lon: Number(targetLoc.lon),
      auto: Boolean(targetLoc.auto)
    };

    var wxUrl =
      'https://api.open-meteo.com/v1/forecast' +
      '?latitude=' + encodeURIComponent(String(loc.lat)) +
      '&longitude=' + encodeURIComponent(String(loc.lon)) +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover' +
      '&hourly=temperature_2m,precipitation_probability,weather_code,uv_index,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,wind_direction_10m_dominant,uv_index_max,sunrise,sunset' +
      '&timezone=auto&forecast_days=8';
    var aqUrl =
      'https://air-quality-api.open-meteo.com/v1/air-quality' +
      '?latitude=' + encodeURIComponent(String(loc.lat)) +
      '&longitude=' + encodeURIComponent(String(loc.lon)) +
      '&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&timezone=auto';

    return Promise.all([
      fetch(wxUrl).then(function (r) { if (!r.ok) throw new Error('HTTP_' + r.status); return r.json(); }),
      fetch(aqUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (pair) {
      return normalizeDirectOpenMeteo(pair[0], pair[1], loc);
    });
  }

  function fetchWeatherForLocation(targetLoc) {
    var isHttp = window.location && (window.location.protocol === 'https:' || window.location.protocol === 'http:');
    var apiUrl = '/api/weather?lat=' + encodeURIComponent(String(targetLoc.lat)) +
      '&lon=' + encodeURIComponent(String(targetLoc.lon)) +
      '&city=' + encodeURIComponent(String(targetLoc.name || '')) +
      '&admin=' + encodeURIComponent(String(targetLoc.admin || '')) +
      '&country=' + encodeURIComponent(String(targetLoc.country || '')) +
      (targetLoc.auto ? '&auto=1' : '&auto=0');

    var req = isHttp
      ? fetch(apiUrl, { headers: { 'Accept': 'application/json' } })
          .then(function (res) { if (!res.ok) throw new Error('EDGE_' + res.status); return res.json(); })
          .then(function (json) {
            if (!json || !json.ok || !json.current) throw new Error('EDGE_EMPTY');
            json.live = true;
            json.location = Object.assign({}, json.location || {}, {
              name: targetLoc.name || (json.location && json.location.name) || '当前位置',
              admin: targetLoc.admin !== undefined ? targetLoc.admin : (json.location && json.location.admin) || '',
              country: targetLoc.country !== undefined ? targetLoc.country : (json.location && json.location.country) || '',
              auto: Boolean(targetLoc.auto)
            });
            return json;
          })
          .catch(function () { return fetchDirectFallback(targetLoc); })
      : fetchDirectFallback(targetLoc);

    return req;
  }

  function refresh(customCity, options) {
    state.loading = true;
    var locPromise;
    if (customCity && Number.isFinite(Number(customCity.lat)) && Number.isFinite(Number(customCity.lon))) {
      state.locStatus = 'manual';
      state.locMessage = '';
      locPromise = Promise.resolve({
        name: customCity.name || '已选城市',
        admin: customCity.admin || '',
        country: customCity.country || '',
        lat: Number(customCity.lat),
        lon: Number(customCity.lon),
        auto: false
      });
    } else {
      locPromise = getDeviceLocation(options || {});
    }

    return locPromise
      .then(fetchWeatherForLocation)
      .then(function (data) {
        state.data = data;
        state.loading = false;
        saveCache(data);
        return data;
      })
      .catch(function (err) {
        state.loading = false;
        throw err;
      });
  }

  function getProvinces() {
    var cn = window.Aether && window.Aether.CnCities;
    return (cn && Array.isArray(cn.provinces)) ? cn.provinces : [];
  }

  function getCitiesByProvince(provName) {
    var cn = window.Aether && window.Aether.CnCities;
    if (!cn || typeof cn.getByProvince !== 'function') return [];
    return cn.getByProvince(provName);
  }

  function searchCities(query) {
    var kw = String(query || '').trim();
    if (!kw) return Promise.resolve(HOT_CITIES.slice(0, 12));

    var out = [];
    var cn = window.Aether && window.Aether.CnCities;
    if (cn && typeof cn.search === 'function') {
      out = cn.search(kw, 36);
    }

    // Also include HOT_CITIES overseas matches (e.g. 东京)
    var low = kw.toLowerCase();
    HOT_CITIES.forEach(function (c) {
      if (c.name.toLowerCase().indexOf(low) >= 0 || c.admin.toLowerCase().indexOf(low) >= 0 || c.country.toLowerCase().indexOf(low) >= 0) {
        var dup = out.some(function (x) { return x.name === c.name && Math.abs(x.lat - c.lat) < 0.25 && Math.abs(x.lon - c.lon) < 0.25; });
        if (!dup) out.push(c);
      }
    });

    // If China offline index already has plenty of hits, return immediately (<2ms)!
    if (out.length >= 6) {
      return Promise.resolve(out.slice(0, 36));
    }

    var isHttp = window.location && (window.location.protocol === 'https:' || window.location.protocol === 'http:');
    var mergeRemote = function (items) {
      if (Array.isArray(items)) {
        items.forEach(function (item) {
          var lat = Number(item.lat !== undefined ? item.lat : item.latitude);
          var lon = Number(item.lon !== undefined ? item.lon : item.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
          var dup = out.some(function (x) { return Math.abs(x.lat - lat) < 0.25 && Math.abs(x.lon - lon) < 0.25; });
          if (!dup) {
            out.push({
              name: item.name,
              admin: item.admin || item.admin1 || '',
              country: item.country || '',
              lat: Number(lat.toFixed(4)),
              lon: Number(lon.toFixed(4))
            });
          }
        });
      }
      return out.slice(0, 36);
    };

    if (!isHttp) {
      return fetch('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(kw) + '&count=8&language=zh&format=json')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { return mergeRemote(d && d.results); })
        .catch(function () { return out; });
    }

    return fetch('/api/weather?q=' + encodeURIComponent(kw), { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('SEARCH_' + r.status); return r.json(); })
      .then(function (d) { return mergeRemote(d && d.results); })
      .catch(function () { return out; });
  }

  function generateWeekSummary(daily) {
    if (!Array.isArray(daily) || daily.length < 2) {
      return '天气数据同步中，稍后展示未来一周趋势简述。';
    }
    var today = daily[0];
    var weekLater = daily[Math.min(7, daily.length - 1)];
    var minAll = Infinity, maxAll = -Infinity;
    var rainyLabels = [];
    var snowyLabels = [];

    daily.slice(1, 8).forEach(function (d, i) {
      if (d.low < minAll) minAll = d.low;
      if (d.high > maxAll) maxAll = d.high;
      var lbl = parseDateLabel(d.date, i + 1).primary;
      if (isSnowyCode(d.code)) snowyLabels.push(lbl);
      else if (isRainyCode(d.code) || d.precipProb >= 55) rainyLabels.push(lbl);
    });

    var diffHigh = Math.round(weekLater.high - today.high);
    var trendText = '';
    if (diffHigh <= -4) trendText = '一周后明显降温（约降 ' + Math.abs(diffHigh) + '°C），注意及时添衣';
    else if (diffHigh >= 4) trendText = '一周后逐步回暖（约升 ' + diffHigh + '°C），体感偏暖舒适';
    else trendText = '未来一周气温波动平缓（' + Math.round(minAll) + '°~' + Math.round(maxAll) + '°C）';

    var precipText = '';
    if (snowyLabels.length) precipText = '；' + snowyLabels.slice(0, 2).join('、') + '有降雪';
    else if (rainyLabels.length) precipText = '；' + rainyLabels.slice(0, 3).join('、') + '有降水，出行记得备伞';
    else precipText = '；整体少雨，适合户外出行';

    var wlInfo = decodeWmo(weekLater.code, 1);
    var wlDate = parseDateLabel(weekLater.date, Math.min(7, daily.length - 1));
    var endText = '。一周后（' + wlDate.sub + '）' + wlInfo.label + ' ' + Math.round(weekLater.low) + '°~' + Math.round(weekLater.high) + '°C。';

    return trendText + precipText + endText;
  }

  function buildHourlyChartSvg(hourly, currentHour, gradSuffix) {
    if (!Array.isArray(hourly) || hourly.length < 2) return '';
    var suf = gradSuffix || 'pop';

    var W = 540, H = 168;
    var padL = 26, padR = 26, padT = 30, padB = 48;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var temps = hourly.map(function (p) { return Number(p.temp); });
    var minT = Math.min.apply(null, temps);
    var maxT = Math.max.apply(null, temps);
    var span = Math.max(4, maxT - minT);
    var minIdx = 0, maxIdx = 0;
    temps.forEach(function (t, i) {
      if (t < temps[minIdx]) minIdx = i;
      if (t > temps[maxIdx]) maxIdx = i;
    });

    var pts = hourly.map(function (p, i) {
      var x = padL + (i / (hourly.length - 1)) * plotW;
      var y = padT + (1 - (p.temp - minT) / span) * plotH;
      return {
        idx: i,
        x: x,
        y: y,
        h: p.hour,
        isTomorrow: Boolean(p.isTomorrow),
        time: p.time,
        temp: p.temp,
        code: p.code,
        precipProb: p.precipProb,
        uv: p.uv || 0,
        windSpeed: p.windSpeed || 0
      };
    });

    var lineD = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i > 0 ? i - 1 : i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = p1.y + (p2.y - p0.y) / 6;
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = p2.y - (p3.y - p1.y) / 6;
      lineD += ' C ' + cp1x.toFixed(1) + ' ' + cp1y.toFixed(1) + ', ' + cp2x.toFixed(1) + ' ' + cp2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }

    var baselineY = padT + plotH + 8;
    var areaD = lineD + ' L ' + pts[pts.length - 1].x.toFixed(1) + ' ' + baselineY + ' L ' + pts[0].x.toFixed(1) + ' ' + baselineY + ' Z';

    var midY = (padT + padT + plotH) / 2;
    var guides =
      '<line class="wx-grid-line" x1="' + padL + '" y1="' + padT + '" x2="' + (W - padR) + '" y2="' + padT + '" />' +
      '<line class="wx-grid-line" x1="' + padL + '" y1="' + midY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + midY.toFixed(1) + '" />' +
      '<line class="wx-grid-line" x1="' + padL + '" y1="' + (padT + plotH) + '" x2="' + (W - padR) + '" y2="' + (padT + plotH) + '" />';

    // Highlight start ("现在") at index 0
    var nowPt = pts[0];
    var nowGuide =
      '<line class="wx-now-line" x1="' + nowPt.x.toFixed(1) + '" y1="' + (padT - 6) + '" x2="' + nowPt.x.toFixed(1) + '" y2="' + baselineY + '" />' +
      '<circle class="wx-now-ring" cx="' + nowPt.x.toFixed(1) + '" cy="' + nowPt.y.toFixed(1) + '" r="7" />' +
      '<circle class="wx-now-dot" cx="' + nowPt.x.toFixed(1) + '" cy="' + nowPt.y.toFixed(1) + '" r="3.6" />';

    // Draw subtle midnight ("明日") boundary divider when window crosses into tomorrow
    var midnightGuide = '';
    var midnightPt = pts.find(function (p) { return p.idx > 0 && p.idx < pts.length - 1 && p.h === 0 && p.isTomorrow; });
    if (midnightPt) {
      midnightGuide =
        '<line class="wx-midnight-line" x1="' + midnightPt.x.toFixed(1) + '" y1="' + (padT - 8) + '" x2="' + midnightPt.x.toFixed(1) + '" y2="' + baselineY + '" />' +
        '<text class="wx-midnight-lbl" x="' + (midnightPt.x + 4).toFixed(1) + '" y="' + (padT - 10) + '" text-anchor="start">明日 →</text>';
    }

    var maxPt = pts[maxIdx];
    var minPt = pts[minIdx];
    var hiBadge =
      '<circle class="wx-ext-hi" cx="' + maxPt.x.toFixed(1) + '" cy="' + maxPt.y.toFixed(1) + '" r="3.5" />' +
      '<text class="wx-ext-txt hi" x="' + maxPt.x.toFixed(1) + '" y="' + Math.max(13, maxPt.y - 10).toFixed(1) + '" text-anchor="middle">高 ' + Math.round(maxPt.temp) + '°</text>';
    var loY = Math.min(baselineY - 2, minPt.y + 15);
    var loBadge =
      '<circle class="wx-ext-lo" cx="' + minPt.x.toFixed(1) + '" cy="' + minPt.y.toFixed(1) + '" r="3.5" />' +
      '<text class="wx-ext-txt lo" x="' + minPt.x.toFixed(1) + '" y="' + loY.toFixed(1) + '" text-anchor="middle">低 ' + Math.round(minPt.temp) + '°</text>';

    // Evenly spaced ticks every 3 hours from Now (idx 0) -> +24h (last idx)
    var ticks = '';
    var lastIdx = pts.length - 1;
    var tickIndices = [];
    for (var ti = 0; ti <= lastIdx; ti += 3) tickIndices.push(ti);
    if (tickIndices[tickIndices.length - 1] !== lastIdx) tickIndices.push(lastIdx);

    tickIndices.forEach(function (idx) {
      var pt = pts[idx];
      if (!pt) return;
      var w = decodeWmo(pt.code, (pt.h >= 6 && pt.h < 18) ? 1 : 0);
      var lbl = idx === 0
        ? '现在'
        : (idx === lastIdx ? ('明' + pad2(pt.h) + '时') : (pad2(pt.h) + '时'));
      var rainStr = pt.precipProb >= 20 ? ('<text class="wx-axis-rain" x="' + pt.x.toFixed(1) + '" y="' + (H - 3) + '" text-anchor="middle">💧' + Math.round(pt.precipProb) + '%</text>') : '';
      ticks +=
        '<text class="wx-axis-ico" x="' + pt.x.toFixed(1) + '" y="' + (baselineY + 15) + '" text-anchor="middle">' + w.icon + '</text>' +
        '<text class="wx-axis-lbl' + (idx === 0 ? ' now' : '') + '" x="' + pt.x.toFixed(1) + '" y="' + (baselineY + 29) + '" text-anchor="middle">' + lbl + '</text>' +
        rainStr;
    });

    var stepW = plotW / (pts.length - 1);
    var hits = pts.map(function (p) {
      var w = decodeWmo(p.code, (p.h >= 6 && p.h < 18) ? 1 : 0);
      var dayPrefix = p.idx === 0 ? '现在' : (p.isTomorrow ? '明天' : '今天');
      return '<rect class="wx-hit" x="' + (p.x - stepW / 2).toFixed(1) + '" y="0" width="' + stepW.toFixed(1) + '" height="' + H + '" ' +
        'data-wx-hour="' + p.h + '" data-wx-day="' + dayPrefix + '" data-wx-time="' + p.time + '" data-wx-temp="' + p.temp.toFixed(1) + '" ' +
        'data-wx-label="' + w.label + '" data-wx-icon="' + w.icon + '" data-wx-rain="' + Math.round(p.precipProb) + '" ' +
        'data-wx-wind="' + Math.round(p.windSpeed) + '" data-wx-uv="' + p.uv + '" ' +
        'data-wx-cx="' + p.x.toFixed(1) + '" data-wx-cy="' + p.y.toFixed(1) + '" />';
    }).join('');

    return (
      '<svg class="wx-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="未来 24 小时温度变化曲线">' +
        '<defs>' +
          '<linearGradient id="wxAreaGrad-' + suf + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#4285f4" stop-opacity="0.28"/>' +
            '<stop offset="100%" stop-color="#4285f4" stop-opacity="0.01"/>' +
          '</linearGradient>' +
          '<linearGradient id="wxLineGrad-' + suf + '" x1="0" y1="0" x2="1" y2="0">' +
            '<stop offset="0%" stop-color="#4285f4"/>' +
            '<stop offset="55%" stop-color="#f9ab00"/>' +
            '<stop offset="100%" stop-color="#ea4335"/>' +
          '</linearGradient>' +
        '</defs>' +
        guides +
        midnightGuide +
        '<path class="wx-area" d="' + areaD + '" fill="url(#wxAreaGrad-' + suf + ')"/>' +
        '<path class="wx-line" d="' + lineD + '" fill="none" stroke="url(#wxLineGrad-' + suf + ')" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
        nowGuide +
        hiBadge +
        loBadge +
        '<circle class="wx-hover-dot hidden" cx="0" cy="0" r="4.5" />' +
        ticks +
        hits +
      '</svg>'
    );
  }

  function getSnapshot() {
    return {
      data: state.data,
      loading: state.loading,
      locStatus: state.locStatus,
      locMessage: state.locMessage
    };
  }

  window.Aether.Weather = {
    HOT_CITIES: HOT_CITIES,
    decodeWmo: decodeWmo,
    parseDateLabel: parseDateLabel,
    describeWind: describeWind,
    describeAqi: describeAqi,
    describeUv: describeUv,
    buildSunArcSvg: buildSunArcSvg,
    generateLifeAdvice: generateLifeAdvice,
    generateWeekSummary: generateWeekSummary,
    buildHourlyChartSvg: buildHourlyChartSvg,
    getSnapshot: getSnapshot,
    getProvinces: getProvinces,
    getCitiesByProvince: getCitiesByProvince,
    refresh: refresh,
    searchCities: searchCities
  };
})();
