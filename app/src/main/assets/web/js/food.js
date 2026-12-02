/* ==========================================================================
   AETHER HUB // "今日吃什么" Time-Aware Meal Engine & Google Multi-Color Wheel
   Time Rules (exact to minute):
     05:00–09:00 -> 早上吃什么 (breakfast)
     11:00–13:00 -> 中午吃什么 (lunch)
     17:00–20:00 -> 晚上吃什么 (dinner)
     Otherwise   -> 今天吃什么 (all)
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var WHEEL_COLORS_LIGHT = ['#4285F4', '#EA4335', '#FBBC05', '#34A853', '#9334E6', '#12B5CB'];
  var WHEEL_COLORS_DARK  = ['#5c9aff', '#f06459', '#f9c74f', '#4ec06e', '#b16df6', '#33c8de'];

  var SCENE_TAGS = {
    all:      { label: '全部口味' },
    takeout:  { label: '外卖快手' },
    dinein:   { label: '堂食解馋' },
    homecook: { label: '自己下厨' },
    healthy:  { label: '减脂轻食' },
    warm:     { label: '暖胃汤面' },
    spicy:    { label: '重口爽辣' }
  };

  var MEAL_LABELS = {
    breakfast: '早餐',
    lunch: '午餐',
    dinner: '晚餐',
    all: '全天'
  };

  // 64 grounded everyday Chinese dishes across breakfast, lunch & dinner
  var DEFAULT_DISHES = [
    // === 早餐 (18) ===
    { id: 'f_b01', name: '现磨豆浆 + 油条', meals: ['breakfast'], tags: ['takeout', 'warm'], note: '经典国民早餐组合，酥脆暖胃' },
    { id: 'f_b02', name: '皮蛋瘦肉粥 + 小笼包', meals: ['breakfast'], tags: ['takeout', 'warm'], note: '绵密好消化，开启温和早晨' },
    { id: 'f_b03', name: '杂粮煎饼果子（加蛋加脆）', meals: ['breakfast'], tags: ['takeout'], note: '碳水蛋白兼备，通勤路上秒拿' },
    { id: 'f_b04', name: '广式肠粉 + 艇仔粥', meals: ['breakfast'], tags: ['dinein', 'warm'], note: '爽滑鲜嫩，配秘制甜酱油绝了' },
    { id: 'f_b05', name: '全麦鸡胸三明治 + 冰美式', meals: ['breakfast'], tags: ['takeout', 'healthy', 'homecook'], note: '高蛋白低负担，提神醒脑' },
    { id: 'f_b06', name: '鲜肉大包 + 茶叶蛋 + 燕麦奶', meals: ['breakfast'], tags: ['takeout', 'warm'], note: '高性价比打工标配，扎实顶饱' },
    { id: 'f_b07', name: '武汉热干面 + 蛋酒', meals: ['breakfast', 'lunch'], tags: ['dinein', 'takeout'], note: '浓郁芝麻酱香气，一口满足' },
    { id: 'f_b08', name: '手抓饼（培根生菜加蛋）', meals: ['breakfast'], tags: ['takeout'], note: '外酥里嫩，3 分钟快速解决' },
    { id: 'f_b09', name: '鲜虾小馄饨', meals: ['breakfast'], tags: ['dinein', 'warm', 'homecook'], note: '紫菜虾皮清汤，暖心暖胃' },
    { id: 'f_b10', name: '牛油果水波蛋吐司', meals: ['breakfast'], tags: ['healthy', 'homecook'], note: '优质脂肪 + 慢碳，精力持久' },
    { id: 'f_b11', name: '羊肉胡辣汤 + 水煎包', meals: ['breakfast'], tags: ['dinein', 'warm', 'spicy'], note: '微辣驱寒，秋冬早晨首选' },
    { id: 'f_b12', name: '桂林卤菜粉', meals: ['breakfast', 'lunch'], tags: ['dinein', 'takeout', 'spicy'], note: '酸豆角配锅烧脆肉，开胃爽口' },
    { id: 'f_b13', name: '生煎包 + 牛肉粉丝汤', meals: ['breakfast', 'lunch'], tags: ['dinein', 'warm'], note: '爆汁底脆，配咖喱粉丝汤绝配' },
    { id: 'f_b14', name: '希腊酸奶水果燕麦碗', meals: ['breakfast'], tags: ['healthy', 'homecook'], note: '轻盈控糖，顺便补充膳食纤维' },
    { id: 'f_b15', name: '肉夹馍 + 豆腐脑', meals: ['breakfast'], tags: ['takeout', 'warm'], note: '酥脆白吉馍夹腊汁肉，幸福感拉满' },
    { id: 'f_b16', name: '番茄鸡蛋挂面', meals: ['breakfast', 'dinner'], tags: ['homecook', 'warm'], note: '10 分钟出锅，家常最抚慰人心' },
    { id: 'f_b17', name: '糯米饭团 + 热豆奶', meals: ['breakfast'], tags: ['takeout'], note: '肉松脆油条咸蛋黄，扛饿一上午' },
    { id: 'f_b18', name: '葱油拌面 + 荷包蛋', meals: ['breakfast', 'lunch'], tags: ['homecook', 'takeout'], note: '焦香葱油拌面，简简单单超好吃' },

    // === 午餐 (24) ===
    { id: 'f_l01', name: '隆江猪脚饭（肥瘦相间）', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein'], note: '软糯入味配酸菜卤蛋，打工人之光' },
    { id: 'f_l02', name: '黄焖鸡米饭（微辣加土豆）', meals: ['lunch', 'dinner'], tags: ['takeout', 'warm'], note: '酱香下饭不踩雷，稳稳解决一餐' },
    { id: 'f_l03', name: '兰州现拉牛肉面（加肉加蛋）', meals: ['lunch', 'dinner'], tags: ['dinein', 'warm'], note: '一清二白三红四绿，热汤最舒坦' },
    { id: 'f_l04', name: '三文鱼牛油果波奇饭', meals: ['lunch', 'dinner'], tags: ['takeout', 'healthy'], note: '高蛋白 Omega-3，下午不犯困' },
    { id: 'f_l05', name: '辣椒炒肉盖浇饭', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein', 'spicy'], note: '湘菜下饭王者，锅气十足' },
    { id: 'f_l06', name: '自选骨汤麻辣烫', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein', 'warm', 'spicy'], note: '想吃啥菜自己挑，荤素均衡' },
    { id: 'f_l07', name: '潮汕牛肉粿条汤', meals: ['lunch', 'dinner'], tags: ['dinein', 'warm', 'healthy'], note: '鲜切吊龙配沙茶酱，清鲜不腻' },
    { id: 'f_l08', name: '广式烧腊双拼饭（叉烧+烧鸭）', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein'], note: '蜜汁叉烧配脆皮烧鸭，双重满足' },
    { id: 'f_l09', name: '日式肥牛温泉蛋丼', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein'], note: '甜咸酱汁裹满米饭，快手又美味' },
    { id: 'f_l10', name: '香煎鸡腿排藜麦轻食沙拉', meals: ['lunch'], tags: ['takeout', 'healthy'], note: '控卡减脂友好，清爽无负担' },
    { id: 'f_l11', name: '重庆小面 / 豌杂面', meals: ['lunch', 'dinner'], tags: ['dinein', 'takeout', 'spicy', 'warm'], note: '软糯豌豆配麻辣红油，一口提神' },
    { id: 'f_l12', name: '酸菜鱼单人套餐', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein', 'spicy', 'warm'], note: '酸爽开胃无刺鱼片，连汤都想喝' },
    { id: 'f_l13', name: '海南文昌鸡饭', meals: ['lunch', 'dinner'], tags: ['dinein', 'healthy', 'warm'], note: '鸡油饭清香不腻，配姜蓉绝佳' },
    { id: 'f_l14', name: '新疆大盘鸡拌面', meals: ['lunch', 'dinner'], tags: ['dinein', 'spicy'], note: '宽皮带面吸满浓郁汤汁，分量扎实' },
    { id: 'f_l15', name: '云南过桥米线', meals: ['lunch', 'dinner'], tags: ['dinein', 'warm'], note: '滚烫鲜汤配十几种小料，仪式感满满' },
    { id: 'f_l16', name: '韩式石锅拌饭 + 大酱汤', meals: ['lunch', 'dinner'], tags: ['dinein', 'takeout'], note: '锅巴香脆蔬菜丰富，营养均衡' },
    { id: 'f_l17', name: '黑椒牛肉意面', meals: ['lunch', 'dinner'], tags: ['takeout', 'homecook'], note: '换换西式口味，浓香不腻' },
    { id: 'f_l18', name: '番茄牛腩煲配米饭', meals: ['lunch', 'dinner'], tags: ['dinein', 'warm', 'homecook'], note: '酸甜浓汤拌饭，秋冬治愈系' },
    { id: 'f_l19', name: '赛百味 / 手工牛肉汉堡', meals: ['lunch'], tags: ['takeout'], note: '快节奏午间高效补充能量' },
    { id: 'f_l20', name: '东北锅包肉 + 蒜蓉油麦菜', meals: ['lunch', 'dinner'], tags: ['dinein'], note: '外酥里嫩酸甜口，解馋首选' },
    { id: 'f_l21', name: '柳州螺蛳粉（加炸蛋）', meals: ['lunch', 'dinner'], tags: ['takeout', 'dinein', 'spicy', 'warm'], note: '嗦粉快乐源泉，炸蛋吸汤一绝' },
    { id: 'f_l22', name: '清炖排骨玉米汤 + 家常炒青菜', meals: ['lunch', 'dinner'], tags: ['homecook', 'warm', 'healthy'], note: '少油少盐，吃得舒服安心' },
    { id: 'f_l23', name: '麻婆豆腐 + 宫保鸡丁双拼', meals: ['lunch', 'dinner'], tags: ['takeout', 'spicy'], note: '经典川菜组合，超下饭' },
    { id: 'f_l24', name: '手打虾滑寿喜锅（单人锅）', meals: ['lunch', 'dinner'], tags: ['dinein', 'warm'], note: '甜鲜汤底配无菌蛋，温暖治愈' },

    // === 晚餐 / 犒劳与轻食 (22) ===
    { id: 'f_d01', name: '潮汕鲜切牛肉火锅', meals: ['dinner'], tags: ['dinein', 'warm', 'healthy'], note: '清汤涮鲜肉，高蛋白不怕胖' },
    { id: 'f_d02', name: '川渝牛油九宫格火锅', meals: ['dinner'], tags: ['dinein', 'spicy', 'warm'], note: '辛苦一天，用热辣火锅彻底解压' },
    { id: 'f_d03', name: '炭火烤肉（厚切五花 + 牛舌）', meals: ['dinner'], tags: ['dinein'], note: '生菜包肉配蒜片，幸福感爆棚' },
    { id: 'f_d04', name: '清蒸鲈鱼 + 白灼菜心', meals: ['dinner'], tags: ['homecook', 'healthy'], note: '晚间低脂高蛋白，鲜嫩无负担' },
    { id: 'f_d05', name: '广式煲仔饭（腊味滑鸡）', meals: ['dinner', 'lunch'], tags: ['dinein', 'takeout', 'warm'], note: '焦香锅巴淋上甜豉油，太香了' },
    { id: 'f_d06', name: '手抓羊排 / 滋补羊蝎子锅', meals: ['dinner'], tags: ['dinein', 'warm'], note: '温补驱寒，晚间大口吃肉超爽' },
    { id: 'f_d07', name: '泰式冬阴功海鲜汤 + 菠萝炒饭', meals: ['dinner'], tags: ['dinein', 'spicy', 'warm'], note: '酸辣开胃，换个东南亚清爽风味' },
    { id: 'f_d08', name: '日式拉面 + 煎饺', meals: ['dinner', 'lunch'], tags: ['dinein', 'warm'], note: '浓醇豚骨汤配溏心蛋，深夜食堂感' },
    { id: 'f_d09', name: '家常可乐鸡翅 + 拍黄瓜', meals: ['dinner'], tags: ['homecook'], note: '零失败快手硬菜，15 分钟上桌' },
    { id: 'f_d10', name: '香辣烤鱼（青花椒 / 蒜香）', meals: ['dinner'], tags: ['dinein', 'spicy'], note: '配菜入味鱼肉焦香，聚餐独食皆宜' },
    { id: 'f_d11', name: '现包韭菜鸡蛋 / 玉米鲜肉水饺', meals: ['dinner', 'lunch'], tags: ['homecook', 'takeout', 'warm'], note: '蘸陈醋辣椒油，百吃不厌' },
    { id: 'f_d12', name: '菌菇土鸡滋补汤锅', meals: ['dinner'], tags: ['dinein', 'warm', 'healthy'], note: '先喝两碗鲜菌汤，温和养胃' },
    { id: 'f_d13', name: '黑椒煎牛排 + 烤西兰花南瓜', meals: ['dinner'], tags: ['homecook', 'healthy'], note: '优质蛋白晚餐，简单有格调' },
    { id: 'f_d14', name: '江西小炒（藜蒿腊肉 + 瓦罐汤）', meals: ['dinner', 'lunch'], tags: ['dinein', 'spicy', 'warm'], note: '烟火气十足，瓦罐汤超解辣' },
    { id: 'f_d15', name: '旋转寿司 / 精致刺身拼盘', meals: ['dinner'], tags: ['dinein', 'healthy'], note: '清淡爽口，按盘控制食量刚刚好' },
    { id: 'f_d16', name: '香煎三文鱼配烤时蔬', meals: ['dinner'], tags: ['homecook', 'healthy'], note: '空气炸锅 12 分钟搞定，健康省事' },
    { id: 'f_d17', name: '老北京铜锅涮肉', meals: ['dinner'], tags: ['dinein', 'warm'], note: '清水锅底配麻酱小料，地道纯粹' },
    { id: 'f_d18', name: '干锅牛蛙 / 干锅虾', meals: ['dinner'], tags: ['dinein', 'spicy'], note: '香辣干香配莲藕土豆片，超级过瘾' },
    { id: 'f_d19', name: '番茄豆腐菌菇汤 + 杂粮饭', meals: ['dinner'], tags: ['homecook', 'healthy', 'warm'], note: '低卡暖胃晚餐，睡前无负担' },
    { id: 'f_d20', name: '街头铁板炒面 / 炒河粉', meals: ['dinner'], tags: ['takeout', 'dinein'], note: '锅气烟火味，偶尔放纵超快乐' },
    { id: 'f_d21', name: '椰子鸡火锅（马蹄竹荪）', meals: ['dinner'], tags: ['dinein', 'warm', 'healthy'], note: '清甜椰汁煮嫩鸡，蘸青桔沙姜绝配' },
    { id: 'f_d22', name: '夜宵微醺小烧烤（羊肉串 + 烤茄子）', meals: ['dinner'], tags: ['dinein', 'takeout', 'spicy'], note: '犒劳辛苦的自己，开心最重要' }
  ];

  function createDefaultFoodState() {
    return {
      customDishes: [],
      blockedIds: []
    };
  }

  // Exact minute-level time slot classifier per user specification:
  // 05:00-09:00 -> 早上吃什么
  // 11:00-13:00 -> 中午吃什么
  // 17:00-20:00 -> 晚上吃什么
  // Otherwise   -> 今天吃什么
  function getCurrentSlot(dateObj) {
    var d = dateObj || new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    var mins = h * 60 + m;

    if (mins >= 5 * 60 && mins <= 9 * 60) {
      return { key: 'breakfast', title: '早上吃什么', label: '早餐时段', range: '05:00–09:00', targetMeal: 'breakfast' };
    }
    if (mins >= 11 * 60 && mins <= 13 * 60) {
      return { key: 'lunch', title: '中午吃什么', label: '午餐时段', range: '11:00–13:00', targetMeal: 'lunch' };
    }
    if (mins >= 17 * 60 && mins <= 20 * 60) {
      return { key: 'dinner', title: '晚上吃什么', label: '晚餐时段', range: '17:00–20:00', targetMeal: 'dinner' };
    }
    var fallbackMeal = h < 10 ? 'breakfast' : (h < 15 ? 'lunch' : 'dinner');
    return { key: 'all', title: '今天吃什么', label: '全天精选', range: '其余时段', targetMeal: fallbackMeal };
  }

  function getAllDishes(foodState) {
    var custom = (foodState && Array.isArray(foodState.customDishes)) ? foodState.customDishes : [];
    return custom.concat(DEFAULT_DISHES);
  }

  function getFilteredDishes(foodState, mealKey, tagKey, keyword, includeBlocked) {
    var blockedSet = {};
    ((foodState && foodState.blockedIds) || []).forEach(function (id) { blockedSet[id] = true; });
    var kw = String(keyword || '').trim().toLowerCase();

    return getAllDishes(foodState).filter(function (dish) {
      if (!includeBlocked && blockedSet[dish.id]) return false;
      if (mealKey && mealKey !== 'all') {
        if (!dish.meals || dish.meals.indexOf(mealKey) === -1) return false;
      }
      if (tagKey && tagKey !== 'all') {
        if (!dish.tags || dish.tags.indexOf(tagKey) === -1) return false;
      }
      if (kw && (dish.name + ' ' + (dish.note || '')).toLowerCase().indexOf(kw) === -1) return false;
      return true;
    });
  }

  function getRecentEatenNames(store, todayKey) {
    var names = {};
    if (!store || !store.days || !window.Aether.Storage) return names;
    var keys = window.Aether.Storage.getLastNDaysKeys(todayKey, 3);
    keys.forEach(function (k) {
      var d = store.days[k];
      if (!d || !d.meals) return;
      ['breakfast', 'lunch', 'dinner'].forEach(function (slot) {
        if (d.meals[slot] && d.meals[slot].name) {
          names[d.meals[slot].name] = true;
        }
      });
    });
    return names;
  }

  // Pick one dish with anti-repeat de-weighting (recent dishes get 0.22 weight)
  function pickWeightedDish(candidates, recentMap) {
    if (!candidates || !candidates.length) return null;
    var totalW = 0;
    var weights = candidates.map(function (c) {
      var w = (recentMap && recentMap[c.name]) ? 0.22 : 1.0;
      totalW += w;
      return w;
    });
    var r = Math.random() * totalW;
    for (var i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[candidates.length - 1];
  }

  // Sample up to 10 crisp wedges for the wheel, prioritizing non-recent dishes
  function sampleWheelSlices(candidates, recentMap, maxSlices) {
    var limit = maxSlices || 10;
    if (!candidates || !candidates.length) return [];
    if (candidates.length <= limit) return candidates.slice();

    var fresh = candidates.filter(function (c) { return !(recentMap && recentMap[c.name]); });
    var recent = candidates.filter(function (c) { return recentMap && recentMap[c.name]; });
    var pool = shuffle(fresh).concat(shuffle(recent));
    return pool.slice(0, limit);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* ========================================================================
     Google 6-Color HiDPI Interactive Spinning Wheel (Canvas)
     ======================================================================== */

  function createWheel(canvas, onFinish) {
    var slices = [];
    var rotation = 0; // radians
    var spinning = false;
    var rafId = null;

    function isDark() {
      return document.documentElement.dataset.theme === 'dark';
    }

    function sizeCanvas() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return null;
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

    function draw() {
      var info = sizeCanvas();
      if (!info) return;
      var ctx = info.ctx, w = info.w, h = info.h;
      var dark = isDark();
      var palette = dark ? WHEEL_COLORS_DARK : WHEEL_COLORS_LIGHT;

      ctx.clearRect(0, 0, w, h);

      var cx = w / 2;
      var cy = h / 2 + 6;
      var r = Math.min(w, h) * 0.43;

      // Outer subtle shadow ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r + 7, 0, Math.PI * 2);
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(66,133,244,0.10)';
      ctx.fill();
      ctx.restore();

      if (!slices.length) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = dark ? '#282a2c' : '#e8f0fe';
        ctx.fill();
        ctx.fillStyle = dark ? '#bdc1c6' : '#5f6368';
        ctx.font = '600 13px "Inter", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('当前筛选暂无菜品', cx, cy);
        return;
      }

      var n = slices.length;
      var step = (Math.PI * 2) / n;

      for (var i = 0; i < n; i++) {
        var startA = rotation + i * step - Math.PI / 2;
        var endA = startA + step;
        var color = palette[i % palette.length];

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, startA, endA);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        ctx.lineWidth = 2;
        ctx.strokeStyle = dark ? '#1e1f20' : '#ffffff';
        ctx.stroke();

        // Dish Name radially inside slice
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startA + step / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = (color === '#FBBC05' || color === '#f9c74f') ? '#202124' : '#ffffff';
        ctx.font = '700 ' + (n > 8 ? '11.5px' : '12.5px') + ' "Inter", "PingFang SC", "Microsoft YaHei UI", sans-serif';
        var label = slices[i].name;
        if (label.length > 8) label = label.slice(0, 7) + '…';
        ctx.fillText(label, r - 14, 0);
        ctx.restore();
      }

      // Outer crisp ring & decorative pegs
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = dark ? '#3c4043' : '#ffffff';
      ctx.stroke();

      for (var p = 0; p < n; p++) {
        var pa = rotation + p * step - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(pa) * (r - 1), cy + Math.sin(pa) * (r - 1), 3, 0, Math.PI * 2);
        ctx.fillStyle = dark ? '#e8eaed' : '#ffffff';
        ctx.fill();
      }

      // Center Hub Circle
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fillStyle = dark ? '#1e1f20' : '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = 3;
      ctx.strokeStyle = '#4285F4';
      ctx.stroke();

      ctx.fillStyle = dark ? '#e8eaed' : '#202124';
      ctx.font = '800 13px "JetBrains Mono", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spinning ? '...' : 'GO', cx, cy + 0.5);

      // Top Pointer Triangle (12 o'clock)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r + 14);
      ctx.lineTo(cx - 11, cy - r - 12);
      ctx.lineTo(cx + 11, cy - r - 12);
      ctx.closePath();
      ctx.fillStyle = '#EA4335';
      ctx.shadowColor = 'rgba(234,67,53,0.45)';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.restore();
    }

    function spin(recentMap) {
      if (spinning || !slices.length) return;
      spinning = true;

      // Pick weighted target index (anti-repeat)
      var winner = pickWeightedDish(slices, recentMap);
      var targetIdx = slices.indexOf(winner);
      if (targetIdx < 0) targetIdx = 0;

      var n = slices.length;
      var step = (Math.PI * 2) / n;
      // Top pointer corresponds to angle 0 relative to -PI/2; slice i spans [rot + i*step, rot + (i+1)*step]
      // So we want rot + (targetIdx + offset)*step === 0 (mod 2PI)
      var innerOffset = 0.2 + Math.random() * 0.6;
      var desiredMod = (Math.PI * 2 - ((targetIdx + innerOffset) * step) % (Math.PI * 2)) % (Math.PI * 2);
      var currentMod = ((rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      var deltaMod = (desiredMod - currentMod + Math.PI * 2) % (Math.PI * 2);
      var extraSpins = (5 + Math.floor(Math.random() * 3)) * Math.PI * 2;
      var startRot = rotation;
      var totalDelta = extraSpins + deltaMod;
      var duration = 3600;
      var startTime = performance.now();

      function frame(now) {
        var t = Math.min(1, (now - startTime) / duration);
        // Quartic ease-out for crisp realistic wheel deceleration
        var eased = 1 - Math.pow(1 - t, 4);
        rotation = startRot + totalDelta * eased;
        draw();

        if (t < 1) {
          rafId = requestAnimationFrame(frame);
        } else {
          spinning = false;
          rafId = null;
          draw();
          if (onFinish) onFinish(slices[targetIdx]);
        }
      }

      rafId = requestAnimationFrame(frame);
    }

    canvas.addEventListener('click', function () {
      if (typeof canvas._onClickSpin === 'function') canvas._onClickSpin();
    });

    return {
      setSlices: function (list) {
        slices = Array.isArray(list) ? list : [];
        if (!spinning) draw();
      },
      getSlices: function () { return slices; },
      draw: draw,
      spin: spin,
      isSpinning: function () { return spinning; },
      onCanvasClick: function (fn) { canvas._onClickSpin = fn; }
    };
  }

  window.Aether.Food = {
    SCENE_TAGS: SCENE_TAGS,
    MEAL_LABELS: MEAL_LABELS,
    DEFAULT_DISHES: DEFAULT_DISHES,
    createDefaultFoodState: createDefaultFoodState,
    getCurrentSlot: getCurrentSlot,
    getAllDishes: getAllDishes,
    getFilteredDishes: getFilteredDishes,
    getRecentEatenNames: getRecentEatenNames,
    pickWeightedDish: pickWeightedDish,
    sampleWheelSlices: sampleWheelSlices,
    createWheel: createWheel
  };
})();
