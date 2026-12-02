/* ==========================================================================
   AETHER // Authentic Old Chinese Almanac (老黄历) + Hourly / 12-Shichen Yi-Ji
   100% Pure Offline Astronomical & Traditional GanZhi Calculation (1900–2100)
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  var LUNAR_INFO = [
    0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
    0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
    0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
    0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
    0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
    0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0,
    0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
    0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6,
    0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
    0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
    0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
    0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
    0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
    0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
    0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0,
    0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06b20,0x1a6c4,0x0aae0,
    0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4,
    0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0,
    0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160,
    0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a2d0,0x0d150,0x0f252,
    0x0d520
  ];

  var STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
  var BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
  var ZODIACS = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'];
  var LUNAR_MONTHS = ['正','二','三','四','五','六','七','八','九','十','冬','腊'];
  var LUNAR_DAYS_PREFIX = ['初','十','廿','三'];
  var LUNAR_NUMS = ['日','一','二','三','四','五','六','七','八','九','十'];

  var SOLAR_TERMS = [
    '小寒','大寒','立春','雨水','惊蛰','春分',
    '清明','谷雨','立夏','小满','芒种','夏至',
    '小暑','大暑','立秋','处暑','白露','秋分',
    '寒露','霜降','立冬','小雪','大雪','冬至'
  ];

  var TERM_INFO = [
    0,21208,42467,63836,85337,107014,128867,150921,173149,195551,218072,240693,
    263343,285989,308563,331033,353350,375494,397447,419210,440795,462224,483532,504758
  ];

  var NAYIN = [
    '海中金','炉中火','大林木','路旁土','剑锋金','山头火','涧下水','城头土','白蜡金','杨柳木',
    '泉中水','屋上土','霹雳火','松柏木','长流水','沙中金','山下火','平地木','壁上土','金箔金',
    '覆灯火','天河水','大驿土','钗钏金','桑柘木','大溪水','沙中土','天上火','石榴木','大海水'
  ];

  // 12 Celestial Duty Officers (十二建除)
  var JIANCHU = ['建','除','满','平','定','执','破','危','成','收','开','闭'];

  // 12 Yellow/Black Path Deities (十二值神 — 青龙/明堂/金匮/天德/玉堂/司命 = 黄道吉)
  var TWELVE_GODS = [
    { name: '青龙', auspicious: true },
    { name: '明堂', auspicious: true },
    { name: '天刑', auspicious: false },
    { name: '朱雀', auspicious: false },
    { name: '金匮', auspicious: true },
    { name: '天德', auspicious: true },
    { name: '白虎', auspicious: false },
    { name: '玉堂', auspicious: true },
    { name: '天牢', auspicious: false },
    { name: '玄武', auspicious: false },
    { name: '司命', auspicious: true },
    { name: '勾陈', auspicious: false }
  ];

  // 28 Lunar Mansions (二十八星宿)
  var MANSIONS = [
    '角木蛟(吉)','亢金龙(凶)','氐土貉(凶)','房日兔(吉)','心月狐(凶)','尾火虎(吉)','箕水豹(吉)',
    '斗木獬(吉)','牛金牛(凶)','女土蝠(凶)','虚日鼠(凶)','危月燕(凶)','室火猪(吉)','壁水貐(吉)',
    '奎木狼(凶)','娄金狗(吉)','胃土雉(吉)','昴日鸡(凶)','毕月乌(吉)','觜火猴(凶)','参水猿(吉)',
    '井木犴(吉)','鬼金羊(凶)','柳土獐(凶)','星日马(凶)','张月鹿(吉)','翼火蛇(凶)','轸水蚓(吉)'
  ];

  // Traditional Old Almanac Yi / Ji rules keyed by JianChu
  var OLD_ALMANAC_RULES = {
    '建': {
      yi: ['出行','上任','立约','会友','求学','规划','祈福'],
      ji: ['动土','破土','开仓','掘井','乘船'],
      jishen: '天德 月德 驿马 天马',
      xiongshen: '月建 小时 土府',
      tip: '建日万象初立，宜定目标、拜会贵人与出行考察，忌仓促动土开仓。'
    },
    '除': {
      yi: ['解除','沐浴','整手足甲','扫舍','求医','治病','复盘清理'],
      ji: ['嫁娶','赴任','远行','开市','安葬'],
      jishen: '月恩 四相 阳德 除神',
      xiongshen: '五虚 九空 往亡',
      tip: '除日宜去旧迎新、整理工作台与清理积压待办，忌盲目铺开新局。'
    },
    '满': {
      yi: ['祭祀','祈福','签约','立券','交易','纳财','会亲友','发布'],
      ji: ['动土','破土','栽种','求医','词讼'],
      jishen: '天喜 天医 玉宇 五合',
      xiongshen: '天狗 归忌 血忌',
      tip: '满日丰盈圆融，最宜商务签约、成果汇报、财务结算与社交联络。'
    },
    '平': {
      yi: ['修造','涂泥','修饰垣墙','平治道涂','日常推进','文档归档'],
      ji: ['祈福','开市','动土','嫁娶','探病'],
      jishen: '守日 天巫 福德 续世',
      xiongshen: '小耗 天贼 月煞',
      tip: '平日平稳中和，按既定节奏稳步交付手头事项最为妥当。'
    },
    '定': {
      yi: ['冠笄','会亲友','立券','交易','安床','定稿决策','结盟'],
      ji: ['词讼','出行','移徙','频繁变动'],
      jishen: '天恩 母仓 三合 临日',
      xiongshen: '官符 死气 游祸',
      tip: '定日宜拍板定案、敲定方案与长期协议，忌举棋不定或打官司。'
    },
    '执': {
      yi: ['祭祀','捕捉','畋猎','结网','深度攻坚','执行核验','立规'],
      ji: ['开市','交易','搬迁','远行','分心多线'],
      jishen: '天德合 时德 民日 宝光',
      xiongshen: '月害 朱雀 勾陈',
      tip: '执日贵在专一笃行，锁定最重要的一项核心任务推进最见成效。'
    },
    '破': {
      yi: ['破屋','坏垣','求医','治病','除弊止损','重构排查'],
      ji: ['嫁娶','开市','立券','签约','移徙','安床'],
      jishen: '月空 鸣吠 普护',
      xiongshen: '月破 大耗 灾煞',
      tip: '破日宜破除陈规、修复隐患、止损清冗，大额签约与重大开业宜缓。'
    },
    '危': {
      yi: ['安床','经络','酝酿','风控备份','静思筹划','纳畜'],
      ji: ['登高','行船','动土','冒险试错','急于求成'],
      jishen: '圣心 益后 敬安',
      xiongshen: '天牢 血支 五墓',
      tip: '危日宜居安思危、做好数据备份与风险复核，行事切忌冒进。'
    },
    '成': {
      yi: ['开市','交易','立券','纳财','嫁娶','入学','上线交付','结项'],
      ji: ['词讼','争执','安葬'],
      jishen: '天愿 三合 天喜 金匮',
      xiongshen: '月厌 地火 复日',
      tip: '成日诸事顺遂，乃上佳黄道成局之象，宜上线交付、签约合作与求学。'
    },
    '收': {
      yi: ['纳财','收债','祭祀','入学','捕捉','归档复盘','收纳整理'],
      ji: ['开市','动土','破土','安葬','新开大坑'],
      jishen: '天仓 敬安 五富 玉堂',
      xiongshen: '小耗 天罡 河魁',
      tip: '收日宜颗粒归仓、阶段总结与催收回款，不宜铺张新开大项目。'
    },
    '开': {
      yi: ['祭祀','祈福','开市','出行','会友','立项启动','洽谈合作'],
      ji: ['破土','安葬','固步自封'],
      jishen: '生气 时阳 天马 司命',
      xiongshen: '五离 阴错 阳错',
      tip: '开日通达舒畅，宜开启新项目、跨界拜访与拓展人脉视野。'
    },
    '闭': {
      yi: ['祭祀','筑堤','补垣','塞穴','闭关写作','深度阅读','休养生息'],
      ji: ['开市','出行','嫁娶','公开路演','动土'],
      jishen: '月德合 母仓 玉宇',
      xiongshen: '血忌 月刑 勾陈',
      tip: '闭日宜向内收敛，适合闭关打磨深度作品、静心阅读与早睡蓄力。'
    }
  };

  // Authentic 12 Shichen time slots (each covers 2 hours)
  var SHICHEN_SLOTS = [
    { idx: 0,  branch: '子', name: '子时', range: '23:00–01:00', hours: [23, 0],  period: '夜半' },
    { idx: 1,  branch: '丑', name: '丑时', range: '01:00–03:00', hours: [1, 2],   period: '鸡鸣' },
    { idx: 2,  branch: '寅', name: '寅时', range: '03:00–05:00', hours: [3, 4],   period: '平旦' },
    { idx: 3,  branch: '卯', name: '卯时', range: '05:00–07:00', hours: [5, 6],   period: '日出' },
    { idx: 4,  branch: '辰', name: '辰时', range: '07:00–09:00', hours: [7, 8],   period: '食时' },
    { idx: 5,  branch: '巳', name: '巳时', range: '09:00–11:00', hours: [9, 10],  period: '隅中' },
    { idx: 6,  branch: '午', name: '午时', range: '11:00–13:00', hours: [11, 12], period: '日中' },
    { idx: 7,  branch: '未', name: '未时', range: '13:00–15:00', hours: [13, 14], period: '日昳' },
    { idx: 8,  branch: '申', name: '申时', range: '15:00–17:00', hours: [15, 16], period: '晡时' },
    { idx: 9,  branch: '酉', name: '酉时', range: '17:00–19:00', hours: [17, 18], period: '日入' },
    { idx: 10, branch: '戌', name: '戌时', range: '19:00–21:00', hours: [19, 20], period: '黄昏' },
    { idx: 11, branch: '亥', name: '亥时', range: '21:00–23:00', hours: [21, 22], period: '人定' }
  ];

  // Hourly Yi / Ji keyed by the hour's Celestial Duty God (青龙..勾陈)
  var SHICHEN_GOD_RULES = {
    '青龙': { yi: ['祈福','订婚','嫁娶','开市','签约','求财','出行'], ji: ['赴任','词讼','争执'] },
    '明堂': { yi: ['修造','入宅','安葬','见贵','求财','洽谈','立项'], ji: ['造船','行舟','盲目投资'] },
    '天刑': { yi: ['求医','排查','风控','静修'], ji: ['祭祀','祈福','酬神','签约','出行','动土'] },
    '朱雀': { yi: ['静心','阅读','自省','整理'], ji: ['诉讼','口舌','谈判','开市','嫁娶'] },
    '金匮': { yi: ['订婚','嫁娶','开市','交易','纳财','求财','上线'], ji: ['祭祀','祈福','动土'] },
    '天德': { yi: ['祈福','求嗣','订婚','嫁娶','出行','求财','会友'], ji: ['造桥','乘船','词讼'] },
    '白虎': { yi: ['祭祀','止损','检修','清冗'], ji: ['嫁娶','移徙','开市','远行','签约'] },
    '玉堂': { yi: ['修造','盖屋','移徙','作灶','安床','写作','求学'], ji: ['祭祀','祈福','动土'] },
    '天牢': { yi: ['复核','备份','休养','冥想'], ji: ['出行','交易','开业','嫁娶','上任'] },
    '玄武': { yi: ['安宁','收纳','早休','复盘'], ji: ['求财','远行','签约','动土','词讼'] },
    '司命': { yi: ['作灶','祭祀','祈福','酬神','求财','见贵','决策'], ji: ['赴任','出行','移徙'] },
    '勾陈': { yi: ['静观','守成','清理','整理'], ji: ['赴任','出行','求财','谈判','嫁娶'] }
  };

  var PENGZU_STEM = ['甲不开仓财物耗散','乙不栽植千株不长','丙不修灶必见灾殃','丁不剃头头必生疮','戊不受田田主不祥','己不破券二比并亡','庚不经络织机虚张','辛不合酱主人不尝','壬不泱水更难提防','癸不词讼理弱敌强'];
  var PENGZU_BRANCH = ['子不问卜自惹祸殃','丑不冠带主不还乡','寅不祭祀神鬼不尝','卯不穿井水泉不香','辰不哭泣必主重丧','巳不远行财物伏藏','午不苫盖屋主更张','未不服药毒气入肠','申不安床鬼祟入房','酉不会客醉坐颠狂','戌不吃犬作怪上床','亥不嫁娶不利新郎'];

  var XISHEN = ['东北','西北','西南','正南','东南','东北','西北','西南','正南','东南'];
  var FUSHEN = ['正北','西南','西北','东南','东南','正北','西南','西北','东南','东南'];
  var CAISHEN = ['东北','东北','西南','西南','正北','正北','正东','正东','正南','正南'];
  var SHA_DIR = ['南','东','北','西'];

  var TAISHEN = [
    '占门碓外东南','碓磨厕外东南','厨灶炉外正南','仓库门外正南','房床栖外正南',
    '占门床外正南','占碓磨外正南','厨灶厕外西南','仓库炉外西南','房床门外西南',
    '占门栖外西南','碓磨床外西南','厨灶碓外西南','仓库厕外正西','房床炉外正西',
    '占门炉外正西','碓磨栖外正西','厨灶床外西北','仓库碓外西北','房床厕外西北'
  ];

  function lYearDays(y) {
    var sum = 348;
    for (var i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0;
    return sum + leapDays(y);
  }
  function leapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
  function leapDays(y) { return leapMonth(y) ? ((LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29) : 0; }
  function monthDays(y, m) { return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29; }

  function formatLunarDay(d) {
    if (d === 10) return '初十';
    if (d === 20) return '二十';
    if (d === 30) return '三十';
    return LUNAR_DAYS_PREFIX[Math.floor(d / 10)] + LUNAR_NUMS[d % 10];
  }

  function getSolarTermDate(year, termIdx) {
    var base = Date.UTC(1900, 0, 6, 2, 5);
    var ms = 31556925974.7 * (year - 1900) + TERM_INFO[termIdx] * 60000;
    var dt = new Date(base + ms);
    return { month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  function getSolarTermInfo(year, month, day) {
    var currentUTC = Date.UTC(year, month - 1, day);
    var todayTerm = null;
    var nextTerm = null;
    var minDiff = 999;
    for (var y = year; y <= year + 1; y++) {
      for (var i = 0; i < 24; i++) {
        var td = getSolarTermDate(y, i);
        var tUTC = Date.UTC(y, td.month - 1, td.day);
        var diff = Math.round((tUTC - currentUTC) / 86400000);
        if (diff === 0 && y === year) todayTerm = SOLAR_TERMS[i];
        else if (diff > 0 && diff < minDiff) {
          minDiff = diff;
          nextTerm = { name: SOLAR_TERMS[i], daysLeft: diff, dateStr: td.month + '月' + td.day + '日' };
        }
      }
    }
    return { todayTerm: todayTerm, nextTerm: nextTerm };
  }

  function getConstellation(month, day) {
    var names = ['摩羯座','水瓶座','双鱼座','白羊座','金牛座','双子座','巨蟹座','狮子座','处女座','天秤座','天蝎座','射手座','摩羯座'];
    var cuts = [20,19,21,20,21,22,23,23,23,24,23,22];
    return day < cuts[month - 1] ? names[month - 1] : names[month];
  }

  function getShichenIndexForHour(hour24) {
    if (hour24 === 23 || hour24 === 0) return 0;
    return Math.floor((hour24 + 1) / 2);
  }

  // Compute authentic 12 Shichen + 24-Hour detailed Yi/Ji schedule
  function computeHourlySchedule(dayStem, dayBranch) {
    // 五鼠遁起时法: 甲己还加甲(0), 乙庚丙作初(2), 丙辛从戊起(4), 丁壬庚子居(6), 戊癸何方发壬子是真途(8)
    var ziStem = (dayStem % 5) * 2;
    // 子丑寅卯辰巳午未申酉戌亥 -> Qinglong start branch for each day branch:
    // 子午起申(8), 丑未起戌(10), 寅申起子(0), 卯酉起寅(2), 辰戌起辰(4), 巳亥起午(6)
    var qinglongStarts = [8, 10, 0, 2, 4, 6, 8, 10, 0, 2, 4, 6];
    var qStart = qinglongStarts[dayBranch];

    var shichenList = SHICHEN_SLOTS.map(function (slot) {
      var hStem = (ziStem + slot.idx) % 10;
      var hBranch = slot.idx;
      var godIdx = (hBranch - qStart + 12) % 12;
      var god = TWELVE_GODS[godIdx];
      var gRules = SHICHEN_GOD_RULES[god.name];
      var clashBranch = (hBranch + 6) % 12;

      return {
        idx: slot.idx,
        name: slot.name,
        period: slot.period,
        range: slot.range,
        hours: slot.hours,
        ganzhi: STEMS[hStem] + BRANCHES[hBranch] + '时',
        god: god.name,
        auspicious: god.auspicious,
        luckLabel: god.auspicious ? '吉' : '凶',
        clash: '冲' + ZODIACS[clashBranch],
        yi: gRules.yi,
        ji: gRules.ji
      };
    });

    // Build explicit 24-hour (00:00..23:00) table mapped cleanly to its Shichen
    var hourly24 = [];
    for (var h = 0; h < 24; h++) {
      var sIdx = getShichenIndexForHour(h);
      var sc = shichenList[sIdx];
      var hStr = (h < 10 ? '0' + h : String(h)) + ':00';
      var nextH = (h + 1) % 24;
      var nextStr = (nextH < 10 ? '0' + nextH : String(nextH)) + ':00';
      hourly24.push({
        hour: h,
        timeLabel: hStr + '–' + nextStr,
        shichenName: sc.name,
        period: sc.period,
        ganzhi: sc.ganzhi,
        god: sc.god,
        auspicious: sc.auspicious,
        luckLabel: sc.luckLabel,
        clash: sc.clash,
        yi: sc.yi,
        ji: sc.ji
      });
    }

    return {
      shichen: shichenList,
      hourly24: hourly24
    };
  }

  function computeAlmanac(dateKey) {
    var parts = String(dateKey).split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);

    var safeYear = Math.max(1900, Math.min(2099, year));
    var baseUTC = Date.UTC(1900, 0, 31);
    var targetUTC = Date.UTC(safeYear, month - 1, day);
    var offset = Math.round((targetUTC - baseUTC) / 86400000);

    var lYear = 1900, temp = 0;
    for (lYear = 1900; lYear < 2101 && offset > 0; lYear++) {
      temp = lYearDays(lYear);
      offset -= temp;
    }
    if (offset < 0) { offset += temp; lYear--; }

    var leap = leapMonth(lYear);
    var isLeap = false;
    var lMonth = 1;
    for (lMonth = 1; lMonth < 13 && offset > 0; lMonth++) {
      if (leap > 0 && lMonth === (leap + 1) && !isLeap) {
        --lMonth; isLeap = true; temp = leapDays(lYear);
      } else {
        temp = monthDays(lYear, lMonth);
      }
      if (isLeap && lMonth === (leap + 1)) isLeap = false;
      offset -= temp;
    }
    if (offset === 0 && leap > 0 && lMonth === leap + 1) {
      if (isLeap) isLeap = false;
      else { isLeap = true; --lMonth; }
    }
    if (offset < 0) { offset += temp; --lMonth; }
    var lDay = offset + 1;

    var gzYearIdx = ((lYear - 1864) % 60 + 60) % 60;
    var yearStem = gzYearIdx % 10;
    var yearBranch = gzYearIdx % 12;

    var monthOrder = (month + 10) % 12;
    var monthBranch = (monthOrder + 2) % 12;
    var monthStem = ((yearStem % 5) * 2 + 2 + monthOrder) % 10;

    var totalDays = Math.round((targetUTC - baseUTC) / 86400000);
    var gzDayIdx = ((totalDays + 40) % 60 + 60) % 60;
    var dayStem = gzDayIdx % 10;
    var dayBranch = gzDayIdx % 12;

    var jianchuIdx = (dayBranch - monthBranch + 12) % 12;
    var jianchu = JIANCHU[jianchuIdx];
    var rules = OLD_ALMANAC_RULES[jianchu];

    // Daily Yellow/Black Path Duty Deity (based on lunar month & day branch)
    var dayGodStart = ((lMonth - 1) * 2) % 12;
    var dayGod = TWELVE_GODS[(dayBranch - dayGodStart + 12) % 12];

    var mansion = MANSIONS[((totalDays % 28) + 28) % 28];
    var taishen = TAISHEN[gzDayIdx % TAISHEN.length];

    var clashBranch = (dayBranch + 6) % 12;
    var clashStem = (dayStem + 6) % 10;
    var sha = SHA_DIR[dayBranch % 4];
    var nayin = NAYIN[Math.floor(gzDayIdx / 2)];
    var termInfo = getSolarTermInfo(safeYear, month, day);
    var schedule = computeHourlySchedule(dayStem, dayBranch);

    var lunarMonthStr = (isLeap ? '闰' : '') + LUNAR_MONTHS[lMonth - 1] + '月';
    var lunarDayStr = formatLunarDay(lDay);

    return {
      dateKey: dateKey,
      solar: { year: year, month: month, day: day, constellation: getConstellation(month, day) },
      lunar: {
        year: lYear,
        monthStr: lunarMonthStr,
        dayStr: lunarDayStr,
        fullStr: '农历' + lunarMonthStr + lunarDayStr,
        zodiac: ZODIACS[yearBranch]
      },
      ganzhi: {
        year: STEMS[yearStem] + BRANCHES[yearBranch] + '年',
        month: STEMS[monthStem] + BRANCHES[monthBranch] + '月',
        day: STEMS[dayStem] + BRANCHES[dayBranch] + '日'
      },
      dutyGod: {
        name: dayGod.name,
        auspicious: dayGod.auspicious,
        dayType: dayGod.auspicious ? '黄道吉日' : '黑道值日'
      },
      mansion: mansion,
      taishen: taishen,
      nayin: nayin,
      jianchu: jianchu + '执位',
      yi: rules.yi,
      ji: rules.ji,
      jishen: rules.jishen,
      xiongshen: rules.xiongshen,
      tip: rules.tip,
      clash: '冲' + ZODIACS[clashBranch] + '(' + STEMS[clashStem] + BRANCHES[clashBranch] + ') 煞' + sha,
      directions: {
        xi: XISHEN[dayStem],
        fu: FUSHEN[dayStem],
        cai: CAISHEN[dayStem]
      },
      pengzu: PENGZU_STEM[dayStem] + ' · ' + PENGZU_BRANCH[dayBranch],
      solarTerm: termInfo,
      shichen: schedule.shichen,
      hourly24: schedule.hourly24
    };
  }

  /* ========================================================================
     On This Day (历史上的今天)
     ======================================================================== */

  var CURATED_HISTORY = {
    '11-26': [
      { year: 1922, category: 'culture', title: '霍华德·卡特开启图坦卡蒙陵墓主墓室', desc: '考古学家霍华德·卡特首次踏入古埃及法老图坦卡蒙几乎完好无损的陵墓，成为20世纪最轰动的考古发现。' },
      { year: 2011, category: 'tech', title: 'NASA“好奇号”火星车发射升空', desc: '美国宇航局发射核动力火星探测器“好奇号”，开启对火星盖尔陨石坑宜居性的深度探索。' },
      { year: 2018, category: 'tech', title: '“洞察号”火星探测器成功着陆火星', desc: '人类首个专门研究火星内部地震波与地核结构的探测器安全降落于埃律西昂平原。' },
      { year: 1865, category: 'culture', title: '《爱丽丝梦游仙境》首版正式发行', desc: '刘易斯·卡罗尔创作的奇幻文学名著问世，深刻影响了现代奇幻文学与流行文化。' }
    ],
    '11-27': [
      { year: 1895, category: 'culture', title: '阿尔弗雷德·诺贝尔立下遗嘱设立诺贝尔奖', desc: '瑞典发明家诺贝尔在巴黎签署遗嘱，决定将巨额遗产设立物理、化学、医学、文学与和平五大奖项，激励人类文明进步。' },
      { year: 1971, category: 'tech', title: '苏联“火星2号”着陆舱抵达火星表面', desc: '“火星2号”成为人类历史上首个触及火星表面的人造物体，开启深空着陆探测先河。' },
      { year: 1940, category: 'culture', title: '功夫巨星李小龙出生于美国旧金山', desc: '武术家与电影人李小龙诞辰，他创立截拳道并将中国功夫文化推向全球舞台。' },
      { year: 2001, category: 'tech', title: '哈勃望远镜首次探测到系外行星大气层', desc: '天文学家利用哈勃空间望远镜在系外行星 HD 209458 b 上检测到钠元素，标志着系外行星大气研究时代来临。' },
      { year: 1095, category: 'history', title: '克莱蒙会议召开，影响中世纪欧亚格局', desc: '欧洲历史重要转折节点之一，对随后数百年的地中海贸易与文化交流产生深远影响。' }
    ],
    '11-28': [
      { year: 1520, category: 'history', title: '麦哲伦船队成功穿越海峡驶入太平洋', desc: '环球航行船队通过南美南端海峡，进入风平浪静的“太平洋”，验证了地球球形航路连通性。' },
      { year: 1964, category: 'tech', title: '“水手4号”火星探测器发射成功', desc: '次年传回人类历史上首批近距离火星表面照片，彻底改变人类对红色星球的认知。' },
      { year: 1967, category: 'tech', title: '人类首次发现脉冲星信号', desc: '剑桥大学研究生乔丝琳·贝尔观测到规律射电脉冲，证实了中子星的存在。' }
    ]
  };

  var UNIVERSAL_HISTORY_FALLBACK = [
    { year: 1969, category: 'tech', title: 'ARPANET 早期节点互联实验推进现代互联网雏形', desc: '分组交换网络架构走出实验室，奠定了 TCP/IP 协议与当代全球信息网络的基础。' },
    { year: 1989, category: 'tech', title: '蒂姆·伯纳斯-李构想万维网（World Wide Web）', desc: '基于超文本与 URL 体系的开放信息共享网络被提出，彻底重塑人类知识传播与协作方式。' },
    { year: 1450, category: 'culture', title: '活字印刷术在欧亚大陆加速普及', desc: '书籍复制成本大幅降低，推动科学革命、启蒙思想与现代公共知识体系的诞生。' },
    { year: 1905, category: 'tech', title: '爱因斯坦奇迹年系列论文重塑现代物理学', desc: '光电效应、布朗运动与狭义相对论同年发表，成为量子力学与现代宇宙学的基石。' },
    { year: 1947, category: 'tech', title: '贝尔实验室成功演示首个点接触晶体管', desc: '半导体晶体管取代笨重真空管，开启集成电路、个人电脑与智能终端的黄金时代。' }
  ];

  var historyCache = {};

  function getOfflineHistory(dateKey) {
    var mmdd = String(dateKey).slice(5, 10);
    if (CURATED_HISTORY[mmdd]) return CURATED_HISTORY[mmdd].slice();
    var seed = Number(mmdd.replace('-', '')) || 1;
    return UNIVERSAL_HISTORY_FALLBACK.map(function (item, idx) {
      return Object.assign({}, item, { _order: (idx + seed) % UNIVERSAL_HISTORY_FALLBACK.length });
    }).sort(function (a, b) { return a._order - b._order; });
  }

  function classifyHistoryText(text) {
    var t = String(text || '');
    if (/科学|发明|发射|航天|卫星|电脑|互联网|物理|诺贝尔|医学|芯片|AI|发现|探测|基因|望远镜|铁路|飞行/.test(t)) return 'tech';
    if (/文学|电影|艺术|音乐|画家|诗人|建筑|博物馆|奥运|大学|出版|考古|剧|书|诞生|出生/.test(t)) return 'culture';
    return 'history';
  }

  function fetchLiveHistory(dateKey) {
    var mmdd = String(dateKey).slice(5, 10);
    if (historyCache[mmdd]) return Promise.resolve({ source: 'live', items: historyCache[mmdd] });
    var parts = mmdd.split('-');
    var url = 'https://zh.wikipedia.org/api/rest_v1/feed/onthisday/selected/' + parts[0] + '/' + parts[1];

    return fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        var list = (data && Array.isArray(data.selected) ? data.selected : []).slice(0, 10).map(function (ev) {
          var fp = ev.pages && ev.pages[0];
          var link = fp && fp.content_urls && fp.content_urls.desktop ? fp.content_urls.desktop.page : '';
          var rawText = ev.text || '';
          return {
            year: ev.year || '',
            category: classifyHistoryText(rawText),
            title: rawText.length > 40 ? rawText.slice(0, 40) + '…' : rawText,
            desc: rawText,
            url: link
          };
        });
        if (!list.length) throw new Error('empty');
        historyCache[mmdd] = list;
        return { source: 'live', items: list };
      })
      .catch(function () {
        return { source: 'offline', items: getOfflineHistory(dateKey) };
      });
  }

  window.Aether.Almanac = {
    computeAlmanac: computeAlmanac,
    getShichenIndexForHour: getShichenIndexForHour,
    getOfflineHistory: getOfflineHistory,
    fetchLiveHistory: fetchLiveHistory
  };
})();
