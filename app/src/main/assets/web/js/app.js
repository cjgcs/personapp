/* ==========================================================================
   AETHER // Grand Cover + 4 Secondary Views Controller
   - Grand Bento Cover landing page with live Pomodoro, Mini 3D Globe, News & Old Almanac
   - Click any event on 3D Globe / Cover / Event List -> drills directly into 2D Flat Map
   - Full Old Chinese Almanac + 24-Hour / 12-Shichen Hourly Yi-Ji
   ========================================================================== */

(function () {
  'use strict';

  var Storage = window.Aether.Storage;
  var Sync = window.Aether.Sync;
  var Reminder = window.Aether.Reminder;
  var AudioEngine = window.Aether.Audio;
  var Markdown = window.Aether.Markdown;
  var Almanac = window.Aether.Almanac;
  var World = window.Aether.World;
  var News = window.Aether.News;
  var Food = window.Aether.Food;
  var Rates = window.Aether.Rates;
  var Weather = window.Aether.Weather;

  var DIAL_RADIUS = 96;
  var DIAL_CIRCUMFERENCE = 2 * Math.PI * DIAL_RADIUS;
  var COVER_DIAL_CIRC = 2 * Math.PI * 50;
  var DEFAULT_TITLE = 'AETHER // 效率与世界简报工作台';

  // Core State
  var store = Storage.load();
  var selectedDate = Storage.todayKey();
  var activeView = 'cover'; // 'cover' | 'workspace' | 'world' | 'news' | 'almanac'

  // Workspace UI State
  var todoFilter = 'all';
  var todoScope = 'all';       // 'all' (所有日期) | 'day' (仅当前日)
  var coverTodoScope = 'all';  // 'all' | 'day'
  var newTaskPriority = 'P1';
  var newTaskEst = 2;
  var mdViewMode = 'preview';
  var dragTaskId = null;

  // World Events UI State
  var worldViewport = null;
  var coverMiniGlobe = null;
  var selectedEventId = null;
  var eventCatFilter = 'all';

  // News UI State
  var newsChannel = 'all';
  var newsSearch = '';

  // Almanac & History UI State
  var hourlyViewMode = '24h'; // '24h' | 'shichen'
  var historyCatFilter = 'all';
  var historyItems = [];
  var historySource = 'offline';

  // Food ("今日吃什么") UI State
  var foodWheel = null;
  var foodMealMode = 'auto'; // 'auto' | 'breakfast' | 'lunch' | 'dinner' | 'all'
  var foodTagFilter = 'all';
  var foodSearch = '';
  var foodShowBlocked = false;
  var foodPickedDish = null;
  var coverFoodPick = null;
  var lastSlotKey = '';

  // Active Reminder Alert State
  var activeAlertTask = null;
  var activeAlertDateKey = null;

  // Real-Time Rates UI State
  var ratesFilter = 'all'; // 'all' | 'fiat' | 'crypto' | 'pinned'
  var ratesSearch = '';
  var convAssetCode = 'USD';
  var convDirection = 'toCny'; // 'toCny' | 'fromCny'
  var ratesPollTimer = null;

  // Weather Forecast Popover UI State
  var weatherOpen = false;
  var weatherPinned = false;
  var weatherHoverTimer = null;
  var weatherSearchTimer = null;
  var weatherPollTimer = null;
  var lastWeatherCityKey = '';
  var dirtyBarDismissedAtCount = 0;

  // Daily & Monthly Income Ticker UI State (Updates Every 2 Seconds)
  var incomeTickerIdx = 0;
  var incomeTickerTimer = null;
  var incomeEntryFilter = 'month'; // 'month' | 'today' | 'all'
  var lastDisplayedTodayIncome = -1;
  var incEntryIcon = '✨';

  // Timer State
  var timer = {
    mode: 'focus',
    running: false,
    totalSec: store.settings.focusMin * 60,
    remainingSec: store.settings.focusMin * 60,
    endAt: null,
    startedAtDate: null,
    intervalId: null,
    cycleCount: 1
  };

  var dom = {};
  function $(id) { return document.getElementById(id); }

  function cacheDom() {
    dom.brandHome = $('brand-home');
    dom.btnBackCover = $('btn-back-cover');
    dom.dateLabel = $('date-label');
    dom.weekdayLabel = $('weekday-label');
    dom.datePicker = $('date-picker');
    dom.btnPrevDay = $('btn-prev-day');
    dom.btnNextDay = $('btn-next-day');
    dom.btnJumpToday = $('btn-jump-today');

    dom.miniPomoPill = $('mini-pomo-pill');
    dom.miniPomoTime = $('mini-pomo-time');
    dom.miniPomoState = $('mini-pomo-state');
    dom.kpiClock = $('kpi-clock');
    dom.btnSyncPill = $('btn-sync-pill');
    dom.syncPillText = $('sync-pill-text');
    dom.btnClearDemo = $('btn-clear-demo');
    dom.btnToggleTheme = $('btn-toggle-theme');
    dom.themePickerWrap = $('theme-picker-wrap');
    dom.themePickerMenu = $('theme-picker-menu');
    dom.btnEnterHud = $('btn-enter-hud');
    dom.btnOpenSettings = $('btn-open-settings');

    // View 0: Grand Cover
    dom.coverGreeting = $('cover-greeting');
    dom.coverSub = $('cover-sub');
    dom.coverShichenText = $('cover-shichen-text');

    // Weather Daily Pill & Hover Popover
    dom.weatherAnchor = $('weather-anchor');
    dom.btnCoverWeather = $('btn-cover-weather');
    dom.weatherPopover = $('weather-popover');
    dom.weatherBackdrop = $('weather-backdrop');
    dom.wxPillIcon = $('wx-pill-icon');
    dom.wxPillCity = $('wx-pill-city');
    dom.wxPillTemp = $('wx-pill-temp');
    dom.wxPillDesc = $('wx-pill-desc');
    dom.wxPillRange = $('wx-pill-range');
    dom.wxPopIcon = $('wx-pop-icon');
    dom.btnWxCityName = $('btn-wx-city-name');
    dom.wxPopCity = $('wx-pop-city');
    dom.wxPopLocTag = $('wx-pop-loc-tag');
    dom.wxPopUpdated = $('wx-pop-updated');
    dom.wxPopTemp = $('wx-pop-temp');
    dom.wxPopDesc = $('wx-pop-desc');
    dom.wxPopHilo = $('wx-pop-hilo');
    dom.btnWxCityToggle = $('btn-wx-city-toggle');
    dom.btnWxOpenDetail = $('btn-wx-open-detail');
    dom.btnWxRefresh = $('btn-wx-refresh');
    dom.btnWxClose = $('btn-wx-close');
    dom.wxMetricFeels = $('wx-metric-feels');
    dom.wxMetricHum = $('wx-metric-hum');
    dom.wxMetricWind = $('wx-metric-wind');
    dom.wxPinState = $('wx-pin-state');
    dom.wxCityPanel = $('wx-city-panel');
    dom.wxCityInput = $('wx-city-input');
    dom.btnWxAutoLoc = $('btn-wx-auto-loc');
    dom.wxProvBar = $('wx-prov-bar');
    dom.wxCityResults = $('wx-city-results');
    dom.wxPop24hTitle = $('wx-pop-24h-title');
    dom.wxHourReadout = $('wx-hour-readout');
    dom.wxHourlyChart = $('wx-hourly-chart');
    dom.wxWeekRangeBadge = $('wx-week-range-badge');
    dom.wxWeekSummary = $('wx-week-summary');
    dom.wxDailyList = $('wx-daily-list');

    // View 7: Full Weather Forecast Secondary Page
    dom.wxPageIcon = $('wx-page-icon');
    dom.wxPageCity = $('wx-page-city');
    dom.wxPageLocTag = $('wx-page-loc-tag');
    dom.wxPageUpdated = $('wx-page-updated');
    dom.wxPageTemp = $('wx-page-temp');
    dom.wxPageDesc = $('wx-page-desc');
    dom.wxPageHilo = $('wx-page-hilo');
    dom.wxPageFeels = $('wx-page-feels');
    dom.wxPageHum = $('wx-page-hum');
    dom.wxPageRain = $('wx-page-rain');
    dom.wxPageCityInput = $('wx-page-city-input');
    dom.btnWxPageAuto = $('btn-wx-page-auto');
    dom.btnWxPageRefresh = $('btn-wx-page-refresh');
    dom.wxPageProvBar = $('wx-page-prov-bar');
    dom.wxPageCityResults = $('wx-page-city-results');
    dom.wxPage24hTitle = $('wx-page-24h-title');
    dom.wxPageHourReadout = $('wx-page-hour-readout');
    dom.wxPageHourlyChart = $('wx-page-hourly-chart');
    dom.wxPageWeekBadge = $('wx-page-week-badge');
    dom.wxPageWeekSummary = $('wx-page-week-summary');
    dom.wxPageDailyList = $('wx-page-daily-list');
    dom.wxDWindLevel = $('wx-d-wind-level');
    dom.wxCompassNeedle = $('wx-compass-needle');
    dom.wxDWindDir = $('wx-d-wind-dir');
    dom.wxDWindSpeed = $('wx-d-wind-speed');
    dom.wxDWindMax = $('wx-d-wind-max');
    dom.wxDAqiBadge = $('wx-d-aqi-badge');
    dom.wxDAqiVal = $('wx-d-aqi-val');
    dom.wxDAqiBar = $('wx-d-aqi-bar');
    dom.wxDPm25 = $('wx-d-pm25');
    dom.wxDPm10 = $('wx-d-pm10');
    dom.wxDO3 = $('wx-d-o3');
    dom.wxDNo2 = $('wx-d-no2');
    dom.wxDAqiAdvice = $('wx-d-aqi-advice');
    dom.wxDUvBadge = $('wx-d-uv-badge');
    dom.wxDUvVal = $('wx-d-uv-val');
    dom.wxDUvPeak = $('wx-d-uv-peak');
    dom.wxDUvBar = $('wx-d-uv-bar');
    dom.wxDPressure = $('wx-d-pressure');
    dom.wxDCloud = $('wx-d-cloud');
    dom.wxDUvAdvice = $('wx-d-uv-advice');
    dom.wxSunBadge = $('wx-sun-badge');
    dom.wxSunArcWrap = $('wx-sun-arc-wrap');
    dom.wxSunDuration = $('wx-sun-duration');
    dom.wxAdviceGrid = $('wx-advice-grid');
    dom.coverKpiMins = $('cover-kpi-mins');
    dom.coverKpiPomos = $('cover-kpi-pomos');
    dom.coverKpiTasks = $('cover-kpi-tasks');
    dom.coverDialProgress = $('cover-dial-progress');
    dom.coverTimerDisplay = $('cover-timer-display');
    dom.coverTimerState = $('cover-timer-state');
    dom.btnCoverTimerToggle = $('btn-cover-timer-toggle');
    dom.btnCoverNewTodo = $('btn-cover-new-todo');
    dom.coverTodoTotal = $('cover-todo-total');
    dom.coverTodoList = $('cover-todo-list');
    dom.coverGlobeCanvas = $('cover-globe-canvas');
    dom.coverEventList = $('cover-event-list');
    dom.coverNewsList = $('cover-news-list');
    dom.coverAlmLunar = $('cover-alm-lunar');
    dom.coverAlmGz = $('cover-alm-gz');
    dom.coverAlmGod = $('cover-alm-god');
    dom.coverAlmYi = $('cover-alm-yi');
    dom.coverAlmJi = $('cover-alm-ji');
    dom.coverHourTitle = $('cover-hour-title');
    dom.coverHourLuck = $('cover-hour-luck');
    dom.coverHourDetail = $('cover-hour-detail');
    dom.coverHistMmdd = $('cover-hist-mmdd');
    dom.coverHistList = $('cover-hist-list');
    dom.navFoodLabel = $('nav-food-label');
    dom.coverFoodHeading = $('cover-food-heading');
    dom.coverFoodSlotBadge = $('cover-food-slot-badge');
    dom.coverFoodRange = $('cover-food-range');
    dom.coverFoodName = $('cover-food-name');
    dom.coverFoodNote = $('cover-food-note');
    dom.btnCoverFoodRoll = $('btn-cover-food-roll');
    dom.btnCoverFoodEat = $('btn-cover-food-eat');
    dom.coverMealB = $('cover-meal-b');
    dom.coverMealL = $('cover-meal-l');
    dom.coverMealD = $('cover-meal-d');

    // Real-Time Rates (Cover Strip + View 6)
    dom.btnCoverRatesOpen = $('btn-cover-rates-open');
    dom.btnCoverRatesMore = $('btn-cover-rates-more');
    dom.btnCoverRatesRefresh = $('btn-cover-rates-refresh');
    dom.coverRatesDot = $('cover-rates-dot');
    dom.coverRatesStrip = $('cover-rates-strip');
    dom.ratesStatusBadge = $('rates-status-badge');
    dom.btnRatesRefresh = $('btn-rates-refresh');
    dom.convAssetSelect = $('conv-asset-select');
    dom.convUnitHint = $('conv-unit-hint');
    dom.convUsdHint = $('conv-usd-hint');
    dom.convForeignInput = $('conv-foreign-input');
    dom.convCnyInput = $('conv-cny-input');
    dom.btnConvSwap = $('btn-conv-swap');
    dom.ratesSearch = $('rates-search');
    dom.ratesCardGrid = $('rates-card-grid');

    // View 1: Workspace
    dom.kpiFocusMins = $('kpi-focus-mins');
    dom.kpiPomodoros = $('kpi-pomodoros');
    dom.kpiCompletion = $('kpi-completion');
    dom.briefAlmanacText = $('brief-almanac-text');
    dom.briefWorldText = $('brief-world-text');
    dom.briefNewsText = $('brief-news-text');
    dom.briefHistoryText = $('brief-history-text');

    dom.mainDialTicks = $('main-dial-ticks');
    dom.mainDialProgress = $('main-dial-progress');
    dom.timerStatusBadge = $('timer-status-badge');
    dom.timerDisplay = $('timer-display');
    dom.timerCycleInfo = $('timer-cycle-info');
    dom.lockedTargetBox = $('locked-target-box');
    dom.lockedTargetTitle = $('locked-target-title');
    dom.lockedTargetPips = $('locked-target-pips');
    dom.btnUnlockTask = $('btn-unlock-task');
    dom.btnTimerToggle = $('btn-timer-toggle');
    dom.timerToggleIcon = $('timer-toggle-icon');
    dom.timerToggleText = $('timer-toggle-text');
    dom.btnTimerReset = $('btn-timer-reset');
    dom.btnTimerSkip = $('btn-timer-skip');
    dom.audioEq = $('audio-eq');
    dom.audioVolume = $('audio-volume');
    dom.audioVolVal = $('audio-vol-val');

    dom.todoPanelTitle = $('todo-panel-title');
    dom.todoCountBadge = $('todo-count-badge');
    dom.btnOpenTodoModal = $('btn-open-todo-modal');
    dom.rolloverBanner = $('rollover-banner');
    dom.rolloverMsg = $('rollover-msg');
    dom.btnRolloverAccept = $('btn-rollover-accept');
    dom.btnRolloverDismiss = $('btn-rollover-dismiss');
    dom.todoAddForm = $('todo-add-form');
    dom.todoInput = $('todo-input');
    dom.todoEstVal = $('todo-est-val');
    dom.btnEstMinus = $('btn-est-minus');
    dom.btnEstPlus = $('btn-est-plus');
    dom.todoList = $('todo-list');

    // Panel 03: Habits & Countdowns
    dom.habitProgressBadge = $('habit-progress-badge');
    dom.habitDateHint = $('habit-date-hint');
    dom.habitList = $('habit-list');
    dom.cdCountHint = $('cd-count-hint');
    dom.countdownList = $('countdown-list');
    dom.btnOpenAddHabit = $('btn-open-add-habit');
    dom.btnOpenAddCountdown = $('btn-open-add-countdown');
    dom.addHabitDialog = $('add-habit-dialog');
    dom.addHabitTitle = $('add-habit-title');
    dom.formAddHabit = $('form-add-habit');
    dom.btnCloseAddHabit = $('btn-close-add-habit');
    dom.btnCancelAddHabit = $('btn-cancel-add-habit');
    dom.hbInId = $('hb-in-id');
    dom.hbPresetBar = $('hb-preset-bar');
    dom.hbInName = $('hb-in-name');
    dom.hbInTarget = $('hb-in-target');
    dom.hbInStep = $('hb-in-step');
    dom.hbInUnit = $('hb-in-unit');
    dom.hbInIcon = $('hb-in-icon');
    dom.hbInColor = $('hb-in-color');
    dom.hbEmojiBar = $('hb-emoji-bar');
    dom.btnHbSubmit = $('btn-hb-submit');
    dom.addCdDialog = $('add-countdown-dialog');
    dom.addCdTitle = $('add-cd-title');
    dom.formAddCd = $('form-add-countdown');
    dom.btnCloseAddCd = $('btn-close-add-cd');
    dom.btnCancelAddCd = $('btn-cancel-add-cd');
    dom.cdInId = $('cd-in-id');
    dom.cdInHolKey = $('cd-in-holkey');
    dom.cdHolidayBar = $('cd-holiday-bar');
    dom.btnCdImportHolidays = $('btn-cd-import-holidays');
    dom.cdInTitle = $('cd-in-title');
    dom.cdInDate = $('cd-in-date');
    dom.cdInRepeat = $('cd-in-repeat');
    dom.cdInIcon = $('cd-in-icon');
    dom.cdInColor = $('cd-in-color');
    dom.cdEmojiBar = $('cd-emoji-bar');
    dom.btnCdSubmit = $('btn-cd-submit');

    // Daily & Monthly Income Bar + Modals
    dom.btnCoverIncomeOpen = $('btn-cover-income-open');
    dom.coverIncSummaryTrigger = $('cover-inc-summary-trigger');
    dom.coverIncToday = $('cover-inc-today');
    dom.coverIncMonth = $('cover-inc-month');
    dom.coverIncTicker = $('cover-inc-ticker');
    dom.coverIncTickerText = $('cover-inc-ticker-text');
    dom.btnCoverAddIncome = $('btn-cover-add-income');
    dom.btnCoverIncomeMgr = $('btn-cover-income-mgr');
    dom.incEntryDialog = $('income-entry-dialog');
    dom.incEntryTitle = $('inc-entry-title');
    dom.formIncEntry = $('form-income-entry');
    dom.btnCloseIncEntry = $('btn-close-inc-entry');
    dom.btnCancelIncEntry = $('btn-cancel-inc-entry');
    dom.incEId = $('inc-e-id');
    dom.incEAmount = $('inc-e-amount');
    dom.incQuickAmts = $('inc-quick-amts');
    dom.incCatBar = $('inc-cat-bar');
    dom.incETitle = $('inc-e-title');
    dom.incEDate = $('inc-e-date');
    dom.incECat = $('inc-e-cat');
    dom.incENote = $('inc-e-note');
    dom.btnIncEntrySubmit = $('btn-inc-entry-submit');
    dom.incMgrDialog = $('income-manager-dialog');
    dom.btnCloseIncMgr = $('btn-close-inc-mgr');
    dom.incMgrToday = $('inc-mgr-today');
    dom.incMgrTodaySub = $('inc-mgr-today-sub');
    dom.incMgrMonthLbl = $('inc-mgr-month-lbl');
    dom.incMgrMonth = $('inc-mgr-month');
    dom.incMgrMonthSub = $('inc-mgr-month-sub');
    dom.btnToggleStreamForm = $('btn-toggle-stream-form');
    dom.btnTestWorkStart = $('btn-test-work-start');
    dom.btnTestWorkEnd = $('btn-test-work-end');
    dom.formIncStream = $('form-income-stream');
    dom.incSId = $('inc-s-id');
    dom.incSName = $('inc-s-name');
    dom.incSMode = $('inc-s-mode');
    dom.incSAmount = $('inc-s-amount');
    dom.incSDays = $('inc-s-days');
    dom.incSStart = $('inc-s-start');
    dom.incSEnd = $('inc-s-end');
    dom.incSBell = $('inc-s-bell');
    dom.incStreamRatePreview = $('inc-stream-rate-preview');
    dom.btnIncStreamSubmit = $('btn-inc-stream-submit');
    dom.btnIncS8h = $('btn-inc-s-8h');
    dom.btnIncS24h = $('btn-inc-s-24h');
    dom.btnCancelStreamForm = $('btn-cancel-stream-form');
    dom.incStreamList = $('inc-stream-list');
    dom.btnMgrAddEntry = $('btn-mgr-add-entry');
    dom.incEntryList = $('inc-entry-list');
    dom.workBellDialog = $('work-bell-dialog');
    dom.workBellBanner = $('work-bell-banner');
    dom.workBellIco = $('work-bell-ico');
    dom.workBellTag = $('work-bell-tag');
    dom.workBellTime = $('work-bell-time');
    dom.workBellTitle = $('work-bell-title');
    dom.workBellDesc = $('work-bell-desc');
    dom.workBellStats = $('work-bell-stats');
    dom.btnWorkBellOk = $('btn-work-bell-ok');
    dom.btnWorkBellAdd = $('btn-work-bell-add');

    dom.toggleYaml = $('toggle-yaml');
    dom.toggleBriefing = $('toggle-briefing');
    dom.btnCopyMd = $('btn-copy-md');
    dom.copyMdText = $('copy-md-text');
    dom.btnExportMd = $('btn-export-md');
    dom.mdPreview = $('md-preview');
    dom.mdRaw = $('md-raw');

    // View 2: World
    dom.worldGlobeCanvas = $('world-globe-canvas');
    dom.worldMapCanvas = $('world-map-canvas');
    dom.worldTooltip = $('world-tooltip');
    dom.toggleGlobeSpin = $('toggle-globe-spin');
    dom.wrapAutoRotate = $('wrap-auto-rotate');
    dom.worldStageHint = $('world-stage-hint');
    dom.worldCountBadge = $('world-count-badge');
    dom.eventSpotlight = $('event-spotlight');
    dom.worldEventList = $('world-event-list');
    dom.btnRefreshWorld = $('btn-refresh-world');
    dom.btnOpenAddEvent = $('btn-open-add-event');
    dom.addEventDialog = $('add-event-dialog');
    dom.formAddEvent = $('form-add-event');
    dom.btnCloseAddEvent = $('btn-close-add-event');
    dom.btnCancelAddEvent = $('btn-cancel-add-event');
    dom.evInPreset = $('ev-in-preset');
    dom.evInTitle = $('ev-in-title');
    dom.evInCat = $('ev-in-cat');
    dom.evInLoc = $('ev-in-loc');
    dom.evInLat = $('ev-in-lat');
    dom.evInLng = $('ev-in-lng');
    dom.evInSummary = $('ev-in-summary');
    dom.evInAdvice = $('ev-in-advice');
    dom.evInUrl = $('ev-in-url');

    // View 3: Domestic Daily News & Unified Detail Modal
    dom.newsSearch = $('news-search');
    dom.btnRefreshNews = $('btn-refresh-news');
    dom.btnOpenAddNews = $('btn-open-add-news');
    dom.newsStatusText = $('news-status-text');
    dom.newsGrid = $('news-grid');
    dom.addNewsDialog = $('add-news-dialog');
    dom.formAddNews = $('form-add-news');
    dom.btnCloseAddNews = $('btn-close-add-news');
    dom.btnCancelAddNews = $('btn-cancel-add-news');
    dom.nwInTitle = $('nw-in-title');
    dom.nwInCh = $('nw-in-ch');
    dom.nwInSource = $('nw-in-source');
    dom.nwInSummary = $('nw-in-summary');
    dom.nwInUrl = $('nw-in-url');

    dom.newsDetailDialog = $('news-detail-dialog');
    dom.newsDetailBadge = $('news-detail-badge');
    dom.newsDetailTitle = $('news-detail-title');
    dom.newsDetailBody = $('news-detail-body');
    dom.btnCloseNewsDetail = $('btn-close-news-detail');

    // View 4: Old Almanac + Hourly + History
    dom.almYm = $('alm-ym');
    dom.almDay = $('alm-day');
    dom.almWeek = $('alm-week');
    dom.almLunarMain = $('alm-lunar-main');
    dom.almDutyGod = $('alm-duty-god');
    dom.almGanzhi = $('alm-ganzhi');
    dom.almTerm = $('alm-term');
    dom.almYi = $('alm-yi');
    dom.almJi = $('alm-ji');
    dom.almJianchu = $('alm-jianchu');
    dom.almNayin = $('alm-nayin');
    dom.almMansion = $('alm-mansion');
    dom.almClash = $('alm-clash');
    dom.almDirs = $('alm-dirs');
    dom.almTaishen = $('alm-taishen');
    dom.almJishen = $('alm-jishen');
    dom.almXiongshen = $('alm-xiongshen');
    dom.almPengzu = $('alm-pengzu');
    dom.almTip = $('alm-tip');
    dom.hourlyGrid = $('hourly-grid');
    dom.historyMmddBadge = $('history-mmdd-badge');
    dom.historySourceTag = $('history-source-tag');
    dom.btnSyncHistory = $('btn-sync-history');
    dom.historyTimeline = $('history-timeline');

    // View 5: Food ("今日吃什么")
    dom.foodPageTitle = $('food-page-title');
    dom.foodAutoTag = $('food-auto-tag');
    dom.foodWheelCanvas = $('food-wheel-canvas');
    dom.btnFoodSpin = $('btn-food-spin');
    dom.btnFoodShuffle = $('btn-food-shuffle');
    dom.foodResBadge = $('food-res-badge');
    dom.foodResTags = $('food-res-tags');
    dom.foodResName = $('food-res-name');
    dom.foodResNote = $('food-res-note');
    dom.foodResBtns = $('food-res-btns');
    dom.btnFoodConfirm = $('btn-food-confirm');
    dom.btnFoodRespin = $('btn-food-respin');
    dom.btnFoodBlock = $('btn-food-block');
    dom.foodCountBadge = $('food-count-badge');
    dom.btnOpenAddFood = $('btn-open-add-food');
    dom.mealLogBreakfast = $('meal-log-breakfast');
    dom.mealLogLunch = $('meal-log-lunch');
    dom.mealLogDinner = $('meal-log-dinner');
    dom.foodSearch = $('food-search');
    dom.toggleShowBlocked = $('toggle-show-blocked');
    dom.foodBlockedCount = $('food-blocked-count');
    dom.foodDishList = $('food-dish-list');
    dom.addFoodDialog = $('add-food-dialog');
    dom.formAddFood = $('form-add-food');
    dom.btnCloseAddFood = $('btn-close-add-food');
    dom.btnCancelAddFood = $('btn-cancel-add-food');
    dom.fdInName = $('fd-in-name');
    dom.fdInNote = $('fd-in-note');

    // HUD & Settings
    dom.hudOverlay = $('hud-overlay');
    dom.btnExitHud = $('btn-exit-hud');
    dom.hudDialTicks = $('hud-dial-ticks');
    dom.hudDialProgress = $('hud-dial-progress');
    dom.hudStatusBadge = $('hud-status-badge');
    dom.hudTimerDisplay = $('hud-timer-display');
    dom.hudCycleInfo = $('hud-cycle-info');
    dom.hudTargetTitle = $('hud-target-title');
    dom.hudTargetPips = $('hud-target-pips');
    dom.btnHudToggle = $('btn-hud-toggle');
    dom.btnHudReset = $('btn-hud-reset');
    dom.btnHudSkip = $('btn-hud-skip');

    dom.settingsDialog = $('settings-dialog');
    dom.btnCloseSettings = $('btn-close-settings');
    dom.syncStatusDesc = $('sync-status-desc');
    dom.cfgSyncPass = $('cfg-sync-pass');
    dom.btnSyncConnect = $('btn-sync-connect');
    dom.btnSyncPull = $('btn-sync-pull');
    dom.btnSyncPush = $('btn-sync-push');
    dom.btnSyncDisconnect = $('btn-sync-disconnect');
    dom.cfgAutoSync5s = $('cfg-auto-sync-5s');
    dom.cfgNotifyEmail = $('cfg-notify-email');
    dom.btnSaveEmail = $('btn-save-email');
    dom.btnTestEmail = $('btn-test-email');
    dom.btnReqNotify = $('btn-req-notify');
    dom.cfgFocusMin = $('cfg-focus-min');

    // Todo Add/Edit Modal & Strong Reminder Alert Dialog
    dom.todoModal = $('todo-modal');
    dom.formTodoModal = $('form-todo-modal');
    dom.todoModalTitle = $('todo-modal-title');
    dom.btnCloseTodoModal = $('btn-close-todo-modal');
    dom.btnCancelTodoModal = $('btn-cancel-todo-modal');
    dom.btnTodoExportIcs = $('btn-todo-export-ics');
    dom.tdInId = $('td-in-id');
    dom.tdInOrigDate = $('td-in-orig-date');
    dom.tdInTitle = $('td-in-title');
    dom.tdInDate = $('td-in-date');
    dom.tdInTime = $('td-in-time');
    dom.tdInLead = $('td-in-lead');
    dom.tdInPrio = $('td-in-prio');
    dom.tdInEst = $('td-in-est');
    dom.tdChPopup = $('td-ch-popup');
    dom.tdChSound = $('td-ch-sound');
    dom.tdChNotify = $('td-ch-notify');
    dom.tdChEmail = $('td-ch-email');
    dom.tdInNote = $('td-in-note');

    dom.remAlertDialog = $('reminder-alert-dialog');
    dom.remAlertMeta = $('rem-alert-meta');
    dom.remAlertPrio = $('rem-alert-prio');
    dom.remAlertTitle = $('rem-alert-title');
    dom.remAlertNote = $('rem-alert-note');
    dom.remAlertEmailStatus = $('rem-alert-email-status');
    dom.btnRemComplete = $('btn-rem-complete');
    dom.btnRemSnooze5 = $('btn-rem-snooze-5');
    dom.btnRemSnooze15 = $('btn-rem-snooze-15');
    dom.btnRemDismiss = $('btn-rem-dismiss');
    dom.cfgShortMin = $('cfg-short-min');
    dom.cfgLongMin = $('cfg-long-min');
    dom.cfgAutoStartBreak = $('cfg-auto-start-break');
    dom.cfgSoundChime = $('cfg-sound-chime');
    dom.btnSaveSettings = $('btn-save-settings');
    dom.btnTestChime = $('btn-test-chime');
    dom.btnExportJson = $('btn-export-json');
    dom.inputImportJson = $('input-import-json');
    dom.btnLoadDemo = $('btn-load-demo');

    dom.toastStack = $('toast-stack');
    dom.syncDirtyBar = $('sync-dirty-bar');
    dom.syncDirtyMsg = $('sync-dirty-msg');
    dom.btnDirtySyncNow = $('btn-dirty-sync-now');
    dom.btnDirtySyncLater = $('btn-dirty-sync-later');
  }

  function currentDay() { return Storage.ensureDay(store, selectedDate); }
  function persist(isSettingsChange) {
    var now = Date.now();
    store.updatedAt = now;
    if (isSettingsChange) store.settingsUpdatedAt = now;
    Storage.save(store);
    if (Sync) Sync.markDirty();
  }

  function showToast(message, variant) {
    var el = document.createElement('div');
    el.className = 'toast' + (variant ? ' ' + variant : '');
    el.textContent = message;
    dom.toastStack.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 2600);
  }

  /* ========================================================================
     Theme & Multi-Page Navigation (Grand Cover <-> 4 Secondary Pages)
     ======================================================================== */

  var VISUAL_STYLE_MAP = {
    'classic-light': { theme: 'light', style: 'classic', label: '经典亮彩（默认）' },
    'classic-dark':  { theme: 'dark',  style: 'classic', label: '经典暗夜模式' },
    'pop':           { theme: 'light', style: 'pop',     label: 'A · 潮酷新粗野主义' },
    'glass':         { theme: 'dark',  style: 'glass',   label: 'B · 苹果空间玻璃态' },
    'te':            { theme: 'light', style: 'te',      label: 'C · TE 工业掌机' }
  };

  function resolveVisualStyleKey(rawKey, fallbackTheme) {
    if (rawKey && VISUAL_STYLE_MAP[rawKey]) return rawKey;
    return fallbackTheme === 'dark' ? 'classic-dark' : 'classic-light';
  }

  function applyVisualStyle(styleKey) {
    var key = resolveVisualStyleKey(styleKey, store.settings && store.settings.theme);
    var cfg = VISUAL_STYLE_MAP[key];
    document.documentElement.dataset.theme = cfg.theme;
    document.documentElement.dataset.style = cfg.style;
    if (store.settings) {
      store.settings.theme = cfg.theme;
      store.settings.visualStyle = key;
    }
    try { localStorage.setItem('aether_visual_style', key); } catch (e) {}

    if (dom.btnToggleTheme) {
      var sun = dom.btnToggleTheme.querySelector('.icon-sun');
      var moon = dom.btnToggleTheme.querySelector('.icon-moon');
      if (sun && moon) {
        sun.classList.toggle('hidden', cfg.theme === 'dark');
        moon.classList.toggle('hidden', cfg.theme !== 'dark');
      }
      dom.btnToggleTheme.dataset.activeStyle = key;
    }
    if (dom.themePickerMenu) {
      dom.themePickerMenu.querySelectorAll('.theme-opt').forEach(function (opt) {
        var isAct = opt.dataset.visualStyle === key;
        opt.classList.toggle('active', isAct);
        opt.setAttribute('aria-checked', String(isAct));
      });
    }
    return cfg;
  }

  function applyTheme(theme) {
    var saved = (store.settings && store.settings.visualStyle) || '';
    if (!saved) {
      try { saved = localStorage.getItem('aether_visual_style') || ''; } catch (e) {}
    }
    if (saved && VISUAL_STYLE_MAP[saved]) {
      applyVisualStyle(saved);
    } else {
      applyVisualStyle(theme === 'dark' ? 'classic-dark' : 'classic-light');
    }
  }

  function switchView(viewName) {
    var valid = ['cover', 'workspace', 'world', 'news', 'almanac', 'food', 'rates', 'weather'];
    if (valid.indexOf(viewName) === -1) viewName = 'cover';
    activeView = viewName;

    valid.forEach(function (v) {
      var el = $('view-' + v);
      if (el) {
        el.classList.toggle('hidden', v !== viewName);
        el.classList.toggle('active', v === viewName);
      }
    });

    dom.btnBackCover.classList.toggle('hidden', viewName === 'cover');

    document.querySelectorAll('.nav-tab, .mob-tab').forEach(function (btn) {
      var isAct = btn.dataset.view === viewName;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });

    if (coverMiniGlobe) coverMiniGlobe.setVisible(viewName === 'cover');
    if (worldViewport) worldViewport.setVisible(viewName === 'world');

    if (weatherOpen && viewName !== 'cover') closeWeatherPopover();

    if (viewName === 'cover') renderCoverView();
    else if (viewName === 'world') renderWorldView();
    else if (viewName === 'news') renderNewsView();
    else if (viewName === 'almanac') renderAlmanacView();
    else if (viewName === 'food') renderFoodView(true);
    else if (viewName === 'rates') renderRatesView();
    else if (viewName === 'weather') renderWeatherPage();

    renderMiniPomoPill();
  }

  function openEventIn2DMap(ev) {
    if (!ev) return;
    selectedEventId = ev.id;
    switchView('world');
    if (worldViewport) {
      worldViewport.jumpTo2DForEvent(ev);
    }
    renderWorldSidebar();
    showToast('已定位至 2D 平面地图：' + ev.location, 'success');
  }

  /* ========================================================================
     SVG Precision Dial & Timer Engine
     ======================================================================== */

  function buildDialTicks(container) {
    var svgNS = 'http://www.w3.org/2000/svg';
    container.innerHTML = '';
    for (var i = 0; i < 60; i++) {
      var angle = (i * 6 - 90) * (Math.PI / 180);
      var isMajor = i % 5 === 0;
      var rOuter = 112;
      var rInner = isMajor ? 104 : 108;
      var line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', (130 + rInner * Math.cos(angle)).toFixed(2));
      line.setAttribute('y1', (130 + rInner * Math.sin(angle)).toFixed(2));
      line.setAttribute('x2', (130 + rOuter * Math.cos(angle)).toFixed(2));
      line.setAttribute('y2', (130 + rOuter * Math.sin(angle)).toFixed(2));
      line.setAttribute('class', isMajor ? 'dial-tick major' : 'dial-tick');
      container.appendChild(line);
    }
  }

  function initDials() {
    buildDialTicks(dom.mainDialTicks);
    buildDialTicks(dom.hudDialTicks);
    [dom.mainDialProgress, dom.hudDialProgress].forEach(function (circle) {
      circle.style.strokeDasharray = String(DIAL_CIRCUMFERENCE);
      circle.style.strokeDashoffset = '0';
    });
    if (dom.coverDialProgress) {
      dom.coverDialProgress.style.strokeDasharray = String(COVER_DIAL_CIRC);
      dom.coverDialProgress.style.strokeDashoffset = '0';
    }
  }

  function formatMMSS(sec) {
    var s = Math.max(0, Math.ceil(sec));
    return Storage.pad2(Math.floor(s / 60)) + ':' + Storage.pad2(s % 60);
  }

  function formatHHMM(dateObj) {
    return Storage.pad2(dateObj.getHours()) + ':' + Storage.pad2(dateObj.getMinutes());
  }

  function getModeDurationSec(mode) {
    if (mode === 'shortBreak') return (store.settings.shortBreakMin || 5) * 60;
    if (mode === 'longBreak') return (store.settings.longBreakMin || 15) * 60;
    return (store.settings.focusMin || 25) * 60;
  }

  function renderMiniPomoPill() {
    var shouldShow = timer.running || (activeView !== 'workspace' && activeView !== 'cover');
    dom.miniPomoPill.classList.toggle('hidden', !shouldShow);
    dom.miniPomoTime.textContent = formatMMSS(timer.remainingSec);
    dom.miniPomoState.textContent = timer.running ? (timer.mode === 'focus' ? '专注中' : '休息中') : '待机';
  }

  function renderTimer() {
    document.body.dataset.timerMode = timer.mode;
    document.body.dataset.timerState = timer.running ? 'running' : 'idle';

    var timeText = formatMMSS(timer.remainingSec);
    dom.timerDisplay.textContent = timeText;
    dom.hudTimerDisplay.textContent = timeText;
    dom.coverTimerDisplay.textContent = timeText;

    var statusText = timer.running
      ? (timer.mode === 'focus' ? 'ENGAGED' : 'RECOVERING')
      : (timer.remainingSec < timer.totalSec ? 'PAUSED' : 'STANDBY');

    dom.timerStatusBadge.textContent = statusText;
    dom.hudStatusBadge.textContent = (timer.mode === 'focus' ? 'FOCUS' : 'BREAK') + ' // ' + statusText;
    dom.coverTimerState.textContent = timer.running ? (timer.mode === 'focus' ? '专注进行中' : '休息恢复中') : '专注待机';

    var cycleStr = 'CYCLE #' + Storage.pad2(timer.cycleCount) + ' · ' + Math.round(timer.totalSec / 60) + 'M';
    dom.timerCycleInfo.textContent = cycleStr;
    dom.hudCycleInfo.textContent = cycleStr;

    var fraction = timer.totalSec > 0 ? Math.max(0, Math.min(1, timer.remainingSec / timer.totalSec)) : 1;
    var offset = DIAL_CIRCUMFERENCE * (1 - fraction);
    dom.mainDialProgress.style.strokeDashoffset = offset.toFixed(2);
    dom.hudDialProgress.style.strokeDashoffset = offset.toFixed(2);
    if (dom.coverDialProgress) {
      dom.coverDialProgress.style.strokeDashoffset = (COVER_DIAL_CIRC * (1 - fraction)).toFixed(2);
    }

    var litTicks = Math.round(fraction * 60);
    [dom.mainDialTicks, dom.hudDialTicks].forEach(function (group) {
      for (var i = 0; i < group.children.length; i++) {
        group.children[i].classList.toggle('active-tick', i < litTicks);
      }
    });

    document.querySelectorAll('.mode-pill').forEach(function (btn) {
      var act = btn.dataset.mode === timer.mode;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', String(act));
    });

    if (timer.running) {
      dom.timerToggleText.textContent = '暂停计时';
      dom.btnHudToggle.textContent = '暂停计时';
      dom.btnCoverTimerToggle.textContent = '暂停计时';
      dom.timerToggleIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
      document.title = timeText + ' · ' + (timer.mode === 'focus' ? '专注中' : '休息中') + ' | AETHER';
    } else {
      var lbl = timer.remainingSec < timer.totalSec ? '继续计时' : (timer.mode === 'focus' ? '启动专注' : '开始休息');
      dom.timerToggleText.textContent = lbl;
      dom.btnHudToggle.textContent = lbl;
      dom.btnCoverTimerToggle.textContent = lbl;
      dom.timerToggleIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>';
      document.title = DEFAULT_TITLE;
    }

    renderMiniPomoPill();
  }

  function startTimer() {
    if (timer.running) return;
    if (timer.remainingSec <= 0) timer.remainingSec = timer.totalSec;
    if (!timer.startedAtDate) timer.startedAtDate = new Date();
    timer.running = true;
    timer.endAt = Date.now() + timer.remainingSec * 1000;
    timer.intervalId = setInterval(function () {
      var left = Math.ceil((timer.endAt - Date.now()) / 1000);
      if (left <= 0) { timer.remainingSec = 0; completePhase(false); }
      else { timer.remainingSec = left; renderTimer(); }
    }, 250);
    renderTimer();
  }

  function pauseTimer() {
    if (!timer.running) return;
    timer.running = false;
    if (timer.intervalId) { clearInterval(timer.intervalId); timer.intervalId = null; }
    timer.remainingSec = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    timer.endAt = null;
    renderTimer();
  }

  function toggleTimer() { if (timer.running) pauseTimer(); else startTimer(); }

  function resetTimer() {
    pauseTimer();
    timer.totalSec = getModeDurationSec(timer.mode);
    timer.remainingSec = timer.totalSec;
    timer.startedAtDate = null;
    renderTimer();
  }

  function setTimerMode(mode, autoStart) {
    pauseTimer();
    timer.mode = mode;
    timer.totalSec = getModeDurationSec(mode);
    timer.remainingSec = timer.totalSec;
    timer.startedAtDate = null;
    renderTimer();
    if (autoStart) startTimer();
  }

  function completePhase(skipped) {
    var wasFocus = timer.mode === 'focus';
    var elapsedSec = timer.totalSec - timer.remainingSec;
    pauseTimer();

    if (wasFocus && (!skipped || elapsedSec >= 60)) {
      var now = new Date();
      var durationMin = skipped ? Math.max(1, Math.round(elapsedSec / 60)) : Math.max(1, Math.round(timer.totalSec / 60));
      var startObj = timer.startedAtDate || new Date(now.getTime() - durationMin * 60000);
      var targetDay = Storage.ensureDay(store, Storage.todayKey());
      var lockedTask = targetDay.tasks.find(function (t) { return t.id === targetDay.lockedTaskId; });
      if (lockedTask) lockedTask.donePomos = (lockedTask.donePomos || 0) + 1;

      targetDay.sessions.push({
        id: Storage.uid('ses'),
        startTime: formatHHMM(startObj),
        endTime: formatHHMM(now),
        durationMin: durationMin,
        taskTitle: lockedTask ? lockedTask.title : '自由专注时段'
      });
      persist();
      showToast('完成 1 个专注番茄（' + durationMin + 'm），已写入时间轴', 'success');
      if (store.settings.soundChime) AudioEngine.playChime('focusDone');

      var nextMode = timer.cycleCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      timer.cycleCount += 1;
      setTimerMode(nextMode, store.settings.autoStartBreak);
      renderAll();
    } else if (!wasFocus) {
      if (!skipped && store.settings.soundChime) AudioEngine.playChime('breakDone');
      showToast('休息结束，准备开始下一轮专注', 'success');
      setTimerMode('focus', false);
    } else {
      var next = timer.cycleCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      setTimerMode(next, false);
      showToast('已切换至休息阶段');
    }
  }

  /* ========================================================================
     Cross-Date All-Todos Aggregator & Date Badge Formatter
     ======================================================================== */

  function getAllTaskEntries() {
    var entries = [];
    var days = store.days || {};
    Object.keys(days).forEach(function (dateKey) {
      var d = days[dateKey];
      if (!d || !Array.isArray(d.tasks)) return;
      d.tasks.forEach(function (task) {
        if (!task || !task.id) return;
        entries.push({ task: task, dateKey: dateKey, day: d });
      });
    });

    var prioRank = { P0: 0, P1: 1, P2: 2 };
    var today = Storage.todayKey();
    entries.sort(function (a, b) {
      // 1. Unfinished tasks first, completed after
      if (Boolean(a.task.done) !== Boolean(b.task.done)) return a.task.done ? 1 : -1;
      // 2. For unfinished tasks: today/overdue/upcoming in chronological order; for completed: newest date first
      if (a.dateKey !== b.dateKey) {
        if (!a.task.done) {
          // Put today's tasks at the very top, then overdue, then upcoming chronologically
          var aToday = a.dateKey === today ? 0 : (a.dateKey < today ? 1 : 2);
          var bToday = b.dateKey === today ? 0 : (b.dateKey < today ? 1 : 2);
          if (aToday !== bToday) return aToday - bToday;
          return a.dateKey < b.dateKey ? -1 : 1;
        }
        return a.dateKey > b.dateKey ? -1 : 1;
      }
      // 3. Same date: tasks with dueTime earlier first, then priority, then newest updatedAt
      var at = a.task.dueTime || '99:99';
      var bt = b.task.dueTime || '99:99';
      if (at !== bt) return at < bt ? -1 : 1;
      var ap = prioRank[a.task.priority] !== undefined ? prioRank[a.task.priority] : 1;
      var bp = prioRank[b.task.priority] !== undefined ? prioRank[b.task.priority] : 1;
      if (ap !== bp) return ap - bp;
      return (Number(b.task.updatedAt) || 0) - (Number(a.task.updatedAt) || 0);
    });
    return entries;
  }

  function formatTaskDateBadge(dateKey, isDone) {
    var today = Storage.todayKey();
    var tomorrow = Storage.offsetDateKey(today, 1);
    var yesterday = Storage.offsetDateKey(today, -1);
    var md = String(dateKey || '').slice(5);
    if (dateKey === today) return { label: '今日', cls: 'today' };
    if (dateKey === tomorrow) return { label: '明天', cls: 'tomorrow' };
    if (dateKey === yesterday) return { label: isDone ? '昨日' : '逾期 昨日', cls: isDone ? '' : 'overdue' };
    if (dateKey < today) return { label: isDone ? md : ('逾期 ' + md), cls: isDone ? '' : 'overdue' };
    return { label: md + ' ' + Storage.getWeekdayZh(dateKey), cls: 'future' };
  }

  /* ========================================================================
     VIEW 0: Grand Bento Cover Renderer
     ======================================================================== */

  function renderCoverView() {
    var now = new Date();
    var h = now.getHours();
    var greet = h < 6 ? '夜深了' : (h < 12 ? '上午好' : (h < 14 ? '中午好' : (h < 19 ? '下午好' : '晚上好')));
    var alm = Almanac.computeAlmanac(selectedDate);
    var curScIdx = Almanac.getShichenIndexForHour(h);
    var curSc = alm.shichen[curScIdx];
    var stats = Markdown.computeStats(currentDay());
    var allEntries = getAllTaskEntries();
    var allDoneCount = allEntries.filter(function (e) { return e.task.done; }).length;

    dom.coverGreeting.textContent = greet + ' · 个人效率与世界简报总览';
    dom.coverSub.textContent = alm.solar.year + '年' + alm.solar.month + '月' + alm.solar.day + '日 ' +
      Storage.getWeekdayZh(selectedDate) + ' · ' + alm.ganzhi.year + ' ' + alm.lunar.fullStr + ' · 点击任意卡片进入对应二级界面';
    dom.coverShichenText.textContent = '当前 ' + curSc.name + '(' + curSc.range + ') · ' + curSc.ganzhi + ' ' + curSc.god + '【' + curSc.luckLabel + '】';

    dom.coverKpiMins.textContent = stats.focusMinutes + 'm';
    dom.coverKpiPomos.textContent = String(stats.pomodoros);
    dom.coverKpiTasks.textContent = allDoneCount + '/' + allEntries.length;

    // Bento 1: All Todos (or Today Only) Preview — scrollable, zero hidden tasks
    var coverEntries = coverTodoScope === 'day'
      ? (currentDay().tasks || []).map(function (t) { return { task: t, dateKey: selectedDate }; })
      : allEntries;
    if (dom.coverTodoTotal) dom.coverTodoTotal.textContent = '(' + coverEntries.length + ')';

    dom.coverTodoList.innerHTML = '';
    if (!coverEntries.length) {
      dom.coverTodoList.innerHTML = '<li class="cover-todo-row"><span class="md-muted">' + (coverTodoScope === 'day' ? '今日暂无待办，可切至「全部」或点击「+ 新增待办」' : '暂无待办任务，点击「+ 新增待办」快速录入') + '</span></li>';
    } else {
      coverEntries.forEach(function (entry) {
        var t = entry.task;
        var li = document.createElement('li');
        li.className = 'cover-todo-row' + (t.done ? ' done' : '');
        var badge = formatTaskDateBadge(entry.dateKey, t.done);
        var dateHtml = coverTodoScope === 'all'
          ? '<span class="todo-date-chip mono ' + badge.cls + '">' + Markdown.escapeHtml(badge.label) + '</span>'
          : '';
        var timeHtml = t.dueTime ? '<span class="todo-time-chip mono">⏰ ' + Markdown.escapeHtml(t.dueTime) + '</span>' : '';
        li.innerHTML =
          '<span class="todo-prio-tag ' + (t.priority || 'P1') + '">' + Markdown.escapeHtml(t.priority || 'P1') + '</span>' +
          dateHtml +
          '<span class="cover-todo-title">' + Markdown.escapeHtml(t.title) + '</span>' +
          timeHtml +
          '<span class="mono" style="font-size:11px;color:var(--text-muted)">' + (t.donePomos || 0) + '/' + (t.est || 1) + '🍅</span>';
        dom.coverTodoList.appendChild(li);
      });
    }

    // Bento 2: Live Mini 3D Globe + Top 3 Global Events (clicking event jumps straight to 2D map!)
    var events = store.worldEvents || [];
    if (coverMiniGlobe) coverMiniGlobe.setEvents(events);
    dom.coverEventList.innerHTML = '';
    events.slice(0, 3).forEach(function (ev) {
      var li = document.createElement('li');
      li.className = 'cover-ev-row';
      var adv = World.generateAdvice ? World.generateAdvice(ev) : (ev.advice || '');
      li.innerHTML =
        '<span class="cover-ev-dot" style="background:' + World.getCategoryColor(ev.category) + '"></span>' +
        '<div class="cover-ev-text">' +
          '<div class="cover-ev-loc">' + Markdown.escapeHtml(ev.location) + (ev.source ? (' · ' + Markdown.escapeHtml(ev.source)) : '') + '</div>' +
          '<div class="cover-ev-title">' + Markdown.escapeHtml(ev.title) + '</div>' +
          (adv ? '<div class="cover-ev-advice">💡 ' + Markdown.escapeHtml(adv) + '</div>' : '') +
        '</div>';
      li.addEventListener('click', function (e) {
        e.stopPropagation();
        openEventIn2DMap(ev);
      });
      dom.coverEventList.appendChild(li);
    });

    // Bento 3: Top 4 highest-priority China Domestic Incident & Major News
    var newsList = store.news || [];
    var coverNews = newsList.slice(0, 4);
    dom.coverNewsList.innerHTML = '';
    coverNews.forEach(function (n) {
      var ch = News.normalizeChannel ? News.normalizeChannel(n.channel) : (n.channel || 'regional');
      var chInfo = News.CHANNELS[ch] || News.CHANNELS.regional;
      var prov = n.province || '全国';
      var sevPrefix = n.severity === 'high' ? '🚨 突发 · ' : (n.severity === 'medium' ? '🔸 重点 · ' : '');
      var card = document.createElement('div');
      card.className = 'cover-nw-item' + (n.severity === 'high' ? ' cover-nw-high' : '');
      card.dataset.ch = ch;
      card.innerHTML =
        '<div class="cover-nw-meta"><span>' + sevPrefix + Markdown.escapeHtml(chInfo.label) + ' · ' + Markdown.escapeHtml(prov) + '</span><span class="mono">' + Markdown.escapeHtml(n.time || '') + '</span></div>' +
        '<div class="cover-nw-title">' + Markdown.escapeHtml(n.title) + '</div>';
      card.addEventListener('click', function (e) {
        e.stopPropagation();
        openNewsDetailModal(n, 'domestic');
      });
      dom.coverNewsList.appendChild(card);
    });

    // Bento 4: Old Almanac + Current Hour Yi-Ji + Top 2 On-This-Day
    dom.coverAlmLunar.textContent = alm.lunar.fullStr;
    dom.coverAlmGz.textContent = alm.ganzhi.year + '(' + alm.lunar.zodiac + ') · ' + alm.ganzhi.day + ' · ' + alm.jianchu;
    dom.coverAlmGod.textContent = alm.dutyGod.dayType + ' · ' + alm.dutyGod.name;
    dom.coverAlmYi.textContent = alm.yi.slice(0, 5).join(' · ');
    dom.coverAlmJi.textContent = alm.ji.slice(0, 4).join(' · ');

    dom.coverHourTitle.textContent = '当前 ' + curSc.name + ' (' + curSc.range + ') · ' + curSc.ganzhi;
    dom.coverHourLuck.textContent = curSc.god + ' · ' + curSc.luckLabel;
    dom.coverHourLuck.classList.toggle('bad', !curSc.auspicious);
    dom.coverHourDetail.textContent = '宜：' + curSc.yi.slice(0, 3).join('、') + ' ｜ 忌：' + curSc.ji.slice(0, 2).join('、');

    dom.coverHistMmdd.textContent = selectedDate.slice(5, 10);
    dom.coverHistList.innerHTML = '';
    (historyItems || []).slice(0, 3).forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'cover-hist-row';
      li.innerHTML =
        '<div class="cover-hist-year mono">' + Markdown.escapeHtml(String(item.year)) + ' 年</div>' +
        '<div class="cover-hist-title">' + Markdown.escapeHtml(item.title) + '</div>';
      dom.coverHistList.appendChild(li);
    });

    renderCoverFoodCard();
    renderCoverRatesStrip();
  }

  function renderCoverFoodCard() {
    if (!Food) return;
    var slot = Food.getCurrentSlot();
    lastSlotKey = slot.key;

    if (dom.navFoodLabel) dom.navFoodLabel.textContent = slot.title;
    if (dom.coverFoodHeading) dom.coverFoodHeading.textContent = slot.title;
    if (dom.coverFoodSlotBadge) dom.coverFoodSlotBadge.textContent = slot.label;
    if (dom.coverFoodRange) dom.coverFoodRange.textContent = slot.range;

    var meals = currentDay().meals || {};
    dom.coverMealB.textContent = (meals.breakfast && meals.breakfast.name) ? meals.breakfast.name : '未记录';
    dom.coverMealL.textContent = (meals.lunch && meals.lunch.name) ? meals.lunch.name : '未记录';
    dom.coverMealD.textContent = (meals.dinner && meals.dinner.name) ? meals.dinner.name : '未记录';

    if (coverFoodPick) {
      dom.coverFoodName.textContent = coverFoodPick.name;
      dom.coverFoodNote.textContent = coverFoodPick.note || '随机灵感推荐 · 点击「就吃这个」打卡';
      dom.btnCoverFoodEat.classList.remove('hidden');
    } else {
      var currentMealRecord = meals[slot.targetMeal];
      if (currentMealRecord && currentMealRecord.name) {
        dom.coverFoodName.textContent = '已选：' + currentMealRecord.name;
        dom.coverFoodNote.textContent = '本时段已打卡 · 也可继续摇签或进转盘换口味';
      } else {
        dom.coverFoodName.textContent = '点下方摇一摇，马上决定' + slot.title;
        dom.coverFoodNote.textContent = '自动避开近 3 天刚吃过的菜品，防连吃不腻';
      }
      dom.btnCoverFoodEat.classList.add('hidden');
    }
  }

  /* ========================================================================
     VIEW 1: Workspace Renderers
     ======================================================================== */

  function renderBriefStrip() {
    var alm = Almanac.computeAlmanac(selectedDate);
    dom.briefAlmanacText.textContent = alm.lunar.fullStr + ' · ' + alm.dutyGod.name + ' · 宜 ' + alm.yi.slice(0, 2).join(' ');
    var evCount = (store.worldEvents || []).length;
    var firstEv = store.worldEvents && store.worldEvents[0];
    dom.briefWorldText.textContent = evCount + ' 项全球热点' + (firstEv ? ' · ' + firstEv.location : '');
    var firstNews = store.news && store.news[0];
    dom.briefNewsText.textContent = firstNews ? firstNews.title : '查看今日五大频道资讯';
    var firstHist = historyItems && historyItems[0];
    dom.briefHistoryText.textContent = firstHist ? (firstHist.year + '年 ' + firstHist.title) : '翻看历史上的今天';
  }

  function renderLockedTarget() {
    var day = currentDay();
    var locked = day.tasks.find(function (t) { return t.id === day.lockedTaskId; });
    if (!locked) {
      dom.lockedTargetBox.classList.remove('has-target');
      dom.btnUnlockTask.classList.add('hidden');
      dom.lockedTargetTitle.textContent = '未锁定任务 — 点击下方待办的瞄准图标';
      dom.lockedTargetPips.innerHTML = '';
      dom.hudTargetTitle.textContent = '自由专注时段';
      dom.hudTargetPips.innerHTML = '';
      return;
    }
    dom.lockedTargetBox.classList.add('has-target');
    dom.btnUnlockTask.classList.remove('hidden');
    dom.lockedTargetTitle.textContent = '[' + locked.priority + '] ' + locked.title;
    dom.hudTargetTitle.textContent = locked.title;

    var est = Math.max(1, locked.est || 1), done = locked.donePomos || 0, html = '';
    for (var i = 0; i < Math.min(Math.max(est, done), 12); i++) {
      html += '<span class="pomo-pip' + (i < done ? (i >= est ? ' over' : ' filled') : '') + '"></span>';
    }
    html += '<span class="pip-counter mono">' + done + '/' + est + ' 🍅</span>';
    dom.lockedTargetPips.innerHTML = html;
    dom.hudTargetPips.innerHTML = html;
  }

  function renderRollover() {
    if (selectedDate !== Storage.todayKey()) { dom.rolloverBanner.classList.add('hidden'); return; }
    var pending = Storage.getYesterdayUnfinished(store, selectedDate);
    if (pending.length > 0) {
      dom.rolloverMsg.textContent = '昨日有 ' + pending.length + ' 项未完成任务，是否结转到今日继续推进？';
      dom.rolloverBanner.classList.remove('hidden');
    } else dom.rolloverBanner.classList.add('hidden');
  }

  function renderTodos() {
    var isAllScope = todoScope === 'all';
    if (dom.todoPanelTitle) {
      dom.todoPanelTitle.textContent = isAllScope ? '全部待办' : (selectedDate === Storage.todayKey() ? '今日待办' : (selectedDate.slice(5) + ' 待办'));
    }

    var sourceEntries = isAllScope
      ? getAllTaskEntries()
      : (currentDay().tasks || []).map(function (t) { return { task: t, dateKey: selectedDate, day: currentDay() }; });

    dom.todoCountBadge.textContent = String(sourceEntries.length);
    var filtered = sourceEntries.filter(function (entry) {
      if (todoFilter === 'active') return !entry.task.done;
      if (todoFilter === 'done') return entry.task.done;
      return true;
    });
    dom.todoList.innerHTML = '';
    if (!filtered.length) {
      var empty = document.createElement('li');
      empty.className = 'todo-empty';
      empty.innerHTML = '<span class="mono">NO TASKS</span>' + (sourceEntries.length === 0 ? '在上方输入框或点击「+ 新增待办」录入你的待办任务' : '当前筛选条件下暂无任务');
      dom.todoList.appendChild(empty);
      return;
    }

    filtered.forEach(function (entry) {
      var task = entry.task;
      var ownerDate = entry.dateKey;
      var ownerDay = entry.day;
      var isLocked = ownerDay.lockedTaskId === task.id;
      var li = document.createElement('li');
      li.className = 'todo-item' + (task.done ? ' done' : '') + (isLocked ? ' locked' : '');
      li.dataset.prio = task.priority || 'P1';
      li.draggable = !isAllScope;

      if (!isAllScope) {
        li.addEventListener('dragstart', function (e) { dragTaskId = task.id; li.classList.add('dragging'); e.dataTransfer.setData('text/plain', task.id); });
        li.addEventListener('dragend', function () {
          dragTaskId = null; li.classList.remove('dragging');
          dom.todoList.querySelectorAll('.drag-over').forEach(function (el) { el.classList.remove('drag-over'); });
        });
        li.addEventListener('dragover', function (e) { e.preventDefault(); if (dragTaskId && dragTaskId !== task.id) li.classList.add('drag-over'); });
        li.addEventListener('dragleave', function () { li.classList.remove('drag-over'); });
        li.addEventListener('drop', function (e) {
          e.preventDefault(); li.classList.remove('drag-over');
          if (!dragTaskId || dragTaskId === task.id) return;
          var list = ownerDay.tasks;
          var from = list.findIndex(function (x) { return x.id === dragTaskId; });
          var to = list.findIndex(function (x) { return x.id === task.id; });
          if (from >= 0 && to >= 0) { list.splice(to, 0, list.splice(from, 1)[0]); persist(); renderTodos(); renderMarkdown(); }
        });
      }

      var checkBtn = document.createElement('button');
      checkBtn.type = 'button'; checkBtn.className = 'todo-check';
      checkBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
      checkBtn.addEventListener('click', function () { task.done = !task.done; task.updatedAt = Date.now(); persist(); renderAll(); });

      var prioTag = document.createElement('span');
      prioTag.className = 'todo-prio-tag ' + (task.priority || 'P1');
      prioTag.textContent = task.priority || 'P1'; prioTag.style.cursor = 'pointer';
      prioTag.addEventListener('click', function () {
        var order = ['P0', 'P1', 'P2'];
        task.priority = order[(order.indexOf(task.priority || 'P1') + 1) % 3];
        task.updatedAt = Date.now();
        persist(); renderAll();
      });

      var mainDiv = document.createElement('div'); mainDiv.className = 'todo-main';
      var textDiv = document.createElement('div'); textDiv.className = 'todo-text';
      textDiv.textContent = task.title; textDiv.title = '双击编辑';
      textDiv.addEventListener('dblclick', function () {
        var input = document.createElement('input');
        input.type = 'text'; input.className = 'todo-edit-input'; input.value = task.title;
        mainDiv.innerHTML = ''; mainDiv.appendChild(input); input.focus(); input.select();
        var doneEdit = false;
        function commit(save) {
          if (doneEdit) return; doneEdit = true;
          if (save && input.value.trim()) { task.title = input.value.trim(); task.updatedAt = Date.now(); persist(); }
          renderAll();
        }
        input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') commit(true); else if (ev.key === 'Escape') commit(false); });
        input.addEventListener('blur', function () { commit(true); });
      });
      mainDiv.appendChild(textDiv);

      // Date Badge (in All-Dates mode) + Scheduled Time / Reminder Channels / Note metadata strip
      if (isAllScope || task.dueTime || task.snoozeUntil || task.note) {
        var metaRow = document.createElement('div');
        metaRow.className = 'todo-sub-meta';
        if (isAllScope) {
          var db = formatTaskDateBadge(ownerDate, task.done);
          var dChip = document.createElement('span');
          dChip.className = 'todo-date-chip mono ' + db.cls;
          dChip.textContent = '📅 ' + db.label;
          metaRow.appendChild(dChip);
        }
        if (task.snoozeUntil && !task.done) {
          var snDt = new Date(Number(task.snoozeUntil));
          var snChip = document.createElement('span');
          snChip.className = 'todo-time-chip snoozed mono';
          snChip.textContent = '⏰ 延后至 ' + formatHHMM(snDt);
          metaRow.appendChild(snChip);
        } else if (task.dueTime) {
          var dueTs = Reminder ? Reminder.parseDueTimestamp(task.dueDate || ownerDate, task.dueTime) : null;
          var isOverdue = !task.done && dueTs && dueTs < Date.now();
          var tChip = document.createElement('span');
          tChip.className = 'todo-time-chip mono' + (isOverdue ? ' overdue' : '');
          var chLabel = Reminder ? Reminder.formatChannelsLabel(task.channels) : '';
          tChip.textContent = '⏰ ' + task.dueTime + (chLabel ? (' · ' + chLabel) : '');
          metaRow.appendChild(tChip);
        }
        if (task.note) {
          var noteSpan = document.createElement('span');
          noteSpan.className = 'todo-note-preview';
          noteSpan.textContent = task.note;
          metaRow.appendChild(noteSpan);
        }
        mainDiv.appendChild(metaRow);
      }

      var pomoChip = document.createElement('span');
      var doneP = task.donePomos || 0, estP = task.est || 1;
      pomoChip.className = 'todo-pomo-chip' + (doneP >= estP ? ' complete' : '');
      pomoChip.textContent = doneP + '/' + estP + ' 🍅';

      var actions = document.createElement('div'); actions.className = 'todo-actions';

      var editBtn = document.createElement('button');
      editBtn.type = 'button'; editBtn.className = 'todo-act-btn';
      editBtn.title = '编辑日期、时间与提醒方式';
      editBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
      editBtn.addEventListener('click', function () {
        openTodoModal(task, ownerDate);
      });

      var lockBtn = document.createElement('button');
      lockBtn.type = 'button'; lockBtn.className = 'todo-act-btn' + (isLocked ? ' active-lock' : '');
      lockBtn.title = isLocked ? '解除锁定' : '锁定为番茄聚焦目标';
      lockBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"></circle><line x1="22" y1="12" x2="18" y2="12"></line><line x1="6" y1="12" x2="2" y2="12"></line><line x1="12" y1="6" x2="12" y2="2"></line><line x1="12" y1="22" x2="12" y2="18"></line></svg>';
      lockBtn.addEventListener('click', function () {
        if (ownerDate !== selectedDate) selectedDate = ownerDate;
        ownerDay.lockedTaskId = isLocked ? null : task.id;
        persist(); renderLockedTarget(); renderTodos();
        if (!isLocked) showToast('已锁定聚焦目标：' + task.title);
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.className = 'todo-act-btn delete'; delBtn.title = '删除任务';
      delBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path></svg>';
      delBtn.addEventListener('click', function () {
        ownerDay.tasks = ownerDay.tasks.filter(function (x) { return x.id !== task.id; });
        if (ownerDay.lockedTaskId === task.id) ownerDay.lockedTaskId = null;
        Storage.recordDeletedTask(store, task.id);
        persist(); renderAll();
      });

      actions.appendChild(editBtn); actions.appendChild(lockBtn); actions.appendChild(delBtn);
      li.appendChild(checkBtn); li.appendChild(prioTag); li.appendChild(mainDiv); li.appendChild(pomoChip); li.appendChild(actions);
      dom.todoList.appendChild(li);
    });
  }

  function openHabitModal(habit) {
    if (!dom.addHabitDialog) return;
    var isEdit = Boolean(habit);
    var hb = isEdit ? Storage.normalizeHabit(habit) : { id: '', name: '', icon: '💧', color: 'blue', target: 2000, step: 250, unit: 'ml' };
    if (dom.addHabitTitle) dom.addHabitTitle.textContent = isEdit ? '编辑每日习惯' : '新增每日习惯';
    if (dom.btnHbSubmit) dom.btnHbSubmit.textContent = isEdit ? '保存修改' : '添加到打卡清单';
    dom.hbInId.value = hb.id || '';
    dom.hbInName.value = hb.name || '';
    dom.hbInTarget.value = String(hb.target || 1);
    dom.hbInStep.value = String(hb.step || 1);
    dom.hbInUnit.value = hb.unit || '次';
    dom.hbInIcon.value = hb.icon || '🎯';
    dom.hbInColor.value = hb.color || 'green';
    dom.addHabitDialog.showModal();
    setTimeout(function () { dom.hbInName.focus(); }, 30);
  }

  function openCountdownModal(cd) {
    if (!dom.addCdDialog) return;
    var isEdit = Boolean(cd);
    if (dom.addCdTitle) dom.addCdTitle.textContent = isEdit ? '编辑重要倒数日' : '新增重要倒数日';
    if (dom.btnCdSubmit) dom.btnCdSubmit.textContent = isEdit ? '保存修改' : '添加到倒数日';
    dom.cdInId.value = isEdit ? (cd.id || '') : '';
    dom.cdInHolKey.value = isEdit ? (cd.holidayKey || '') : '';
    dom.cdInTitle.value = isEdit ? (cd.title || '') : '';
    dom.cdInDate.value = isEdit ? (cd.nextDate || cd.targetDate || Storage.todayKey()) : Storage.offsetDateKey(Storage.todayKey(), 7);
    dom.cdInRepeat.value = isEdit ? (cd.repeat || 'none') : 'none';
    dom.cdInIcon.value = isEdit ? (cd.icon || '🎉') : '🎉';
    dom.cdInColor.value = isEdit ? (cd.color || 'yellow') : 'yellow';
    dom.addCdDialog.showModal();
    setTimeout(function () { dom.cdInTitle.focus(); }, 30);
  }

  function renderHabits() {
    if (!dom.habitList) return;
    var habits = Array.isArray(store.habits) ? store.habits.map(Storage.normalizeHabit) : [];
    var day = currentDay();
    var last7 = Storage.getLastNDaysKeys(selectedDate, 7);
    var doneCount = habits.filter(function (h) { return Storage.getHabitProgress(day, h).done; }).length;

    if (dom.habitProgressBadge) dom.habitProgressBadge.textContent = doneCount + '/' + habits.length;
    if (dom.habitDateHint) {
      dom.habitDateHint.textContent = (selectedDate === Storage.todayKey() ? '今日' : selectedDate.slice(5)) + ' · 点击递增达标';
    }

    dom.habitList.innerHTML = '';
    if (!habits.length) {
      dom.habitList.innerHTML = '<li class="todo-empty"><span class="mono">NO HABITS</span>点击右上角「+ 习惯」选择喝水/走路/早起或自定义</li>';
      return;
    }

    habits.forEach(function (habit) {
      var prog = Storage.getHabitProgress(day, habit);
      var done = prog.done;
      var st = Storage.computeHabitStreak(store, habit, selectedDate);
      var colorCls = 'c-' + (habit.color || 'green');
      var isMultiStep = habit.target > 1 || habit.step !== 1;
      var stepLabel = isMultiStep
        ? ('+' + habit.step + (habit.unit || ''))
        : (done ? '已打卡' : '+1' + (habit.unit || '次'));

      var li = document.createElement('li');
      li.className = 'habit-row' + (done ? ' done' : '');
      li.title = isMultiStep
        ? ('点击增加 ' + habit.step + (habit.unit || '') + '，达到 ' + habit.target + (habit.unit || '') + ' 自动完成')
        : (done ? '点击取消该日打卡' : '点击一键完成打卡');

      var dotsHtml = last7.map(function (dk, idx) {
        var dObj = store.days && store.days[dk];
        var hit = Storage.isHabitDone(dObj, habit, habits);
        return '<span class="hb-dot' + (hit ? (' hit ' + colorCls) : '') + (idx === 6 ? ' cur' : '') + '" title="' + dk + (hit ? ' 已达标' : ' 未达标') + '"></span>';
      }).join('');

      var minusBtnHtml = (isMultiStep && prog.value > 0)
        ? '<button type="button" class="hb-step-btn minus mono" title="减少 ' + habit.step + (habit.unit || '') + '" aria-label="减少进度">−</button>'
        : '';

      li.innerHTML =
        '<div class="hb-main-line">' +
          '<span class="hb-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></span>' +
          '<span class="hb-ico" aria-hidden="true">' + Markdown.escapeHtml(habit.icon || '🎯') + '</span>' +
          '<span class="hb-name">' + Markdown.escapeHtml(habit.name) + '</span>' +
          '<div class="hb-step-controls">' +
            minusBtnHtml +
            '<button type="button" class="hb-step-btn mono" data-hb-plus="1">' + Markdown.escapeHtml(stepLabel) + '</button>' +
          '</div>' +
          '<span class="hb-streak mono' + (st.streak > 0 ? ' hot' : '') + '">' + (st.streak > 0 ? ('🔥 ' + st.streak + '天') : '0天') + '</span>' +
          '<button type="button" class="hc-edit-btn" title="编辑习惯目标与步长" aria-label="编辑习惯">✎</button>' +
          '<button type="button" class="hc-del-btn" title="删除习惯" aria-label="删除习惯">✕</button>' +
        '</div>' +
        '<div class="hb-prog-line">' +
          '<div class="hb-prog-track"><div class="hb-prog-fill ' + colorCls + '" style="width:' + prog.pct + '%"></div></div>' +
          '<span class="hb-prog-val mono">' + prog.value + '/' + prog.target + Markdown.escapeHtml(habit.unit || '') + '</span>' +
          '<span class="hb-dots" aria-hidden="true">' + dotsHtml + '</span>' +
        '</div>';

      function applyStep(delta) {
        var res = Storage.stepHabitProgress(store, selectedDate, habit, delta);
        persist();
        renderHabits();
        renderMarkdown();
        if (res.justCompleted) {
          var nextSt = Storage.computeHabitStreak(store, habit, selectedDate);
          showToast('🎉 ' + (habit.icon || '✓') + ' 「' + habit.name + '」已达标（' + res.value + '/' + res.target + (habit.unit || '') + '）！连续 ' + nextSt.streak + ' 天', 'success');
        }
      }

      li.addEventListener('click', function () { applyStep(1); });
      var plusBtn = li.querySelector('[data-hb-plus]');
      if (plusBtn) plusBtn.addEventListener('click', function (e) { e.stopPropagation(); applyStep(1); });
      var minusBtn = li.querySelector('.hb-step-btn.minus');
      if (minusBtn) minusBtn.addEventListener('click', function (e) { e.stopPropagation(); applyStep(-1); });

      li.querySelector('.hc-edit-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        openHabitModal(habit);
      });

      li.querySelector('.hc-del-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        store.habits = (store.habits || []).filter(function (x) { return x.id !== habit.id; });
        Storage.recordDeletedHabit(store, habit.id);
        persist();
        renderHabits();
        renderMarkdown();
        showToast('已删除习惯：' + habit.name);
      });

      dom.habitList.appendChild(li);
    });
  }

  function getSortedCountdownEntries(baseDateKey) {
    var list = Array.isArray(store.countdowns) ? store.countdowns : [];
    return list.map(function (cd) {
      var st = Storage.computeCountdownStatus(cd, baseDateKey);
      return Object.assign({}, cd, st);
    }).sort(function (a, b) {
      var aPast = a.kind === 'past' ? 1 : 0;
      var bPast = b.kind === 'past' ? 1 : 0;
      if (aPast !== bPast) return aPast - bPast;
      return a.days - b.days;
    });
  }

  function renderCountdowns() {
    if (!dom.countdownList) return;
    var items = getSortedCountdownEntries(selectedDate);
    if (dom.cdCountHint) dom.cdCountHint.textContent = items.length ? ('共 ' + items.length + ' 项 · 点卡片可编辑') : '暂无倒数日';

    dom.countdownList.innerHTML = '';
    if (!items.length) {
      dom.countdownList.innerHTML = '<li class="todo-empty"><span class="mono">NO COUNTDOWN</span>点击「+ 倒数日」添加法定节假日、发薪日或生日</li>';
      return;
    }

    items.forEach(function (cd) {
      var li = document.createElement('li');
      li.className = 'cd-card c-' + (cd.color || 'yellow') + (cd.kind === 'today' ? ' is-today' : '') + (cd.kind === 'past' ? ' is-past' : '');
      li.title = '点击编辑此倒数日';
      var daysHtml = cd.kind === 'today'
        ? '<span class="cd-days">🎉 就是今天</span>'
        : (cd.kind === 'past'
          ? '<span class="cd-days">已过去 <em class="mono">' + cd.days + '</em> 天</span>'
          : '<span class="cd-days">还有 <em class="mono">' + cd.days + '</em> 天</span>');

      li.innerHTML =
        '<div class="cd-top">' +
          '<span class="cd-ico" aria-hidden="true">' + Markdown.escapeHtml(cd.icon || '⏳') + '</span>' +
          '<span class="cd-title">' + Markdown.escapeHtml(cd.title) + '</span>' +
          '<span class="cd-repeat">' + Markdown.escapeHtml(cd.repeatLabel) + '</span>' +
          '<button type="button" class="hc-edit-btn" title="编辑倒数日" aria-label="编辑倒数日">✎</button>' +
          '<button type="button" class="hc-del-btn" title="删除倒数日" aria-label="删除倒数日">✕</button>' +
        '</div>' +
        '<div class="cd-bottom">' +
          '<span class="cd-date mono">' + Markdown.escapeHtml(cd.nextDate + ' · ' + Storage.getWeekdayZh(cd.nextDate)) + '</span>' +
          daysHtml +
        '</div>';

      li.addEventListener('click', function () {
        openCountdownModal(cd);
      });

      li.querySelector('.hc-edit-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        openCountdownModal(cd);
      });

      li.querySelector('.hc-del-btn').addEventListener('click', function (e) {
        e.stopPropagation();
        store.countdowns = (store.countdowns || []).filter(function (x) { return x.id !== cd.id; });
        Storage.recordDeletedCountdown(store, cd.id);
        persist();
        renderCountdowns();
        renderMarkdown();
        showToast('已删除倒数日：' + cd.title);
      });

      dom.countdownList.appendChild(li);
    });
  }

  function buildMarkdownOpts() {
    var day = currentDay();
    var habitsSummary = (store.habits || []).map(function (h) {
      var hb = Storage.normalizeHabit(h);
      var prog = Storage.getHabitProgress(day, hb);
      return {
        id: hb.id,
        name: hb.name,
        icon: hb.icon,
        value: prog.value,
        target: hb.target,
        unit: hb.unit,
        done: prog.done,
        streak: Storage.computeHabitStreak(store, hb, selectedDate).streak
      };
    });
    return {
      includeYaml: Boolean(store.settings.includeYaml),
      includeBriefing: Boolean(store.settings.includeBriefing),
      almanac: Almanac.computeAlmanac(selectedDate),
      habitsSummary: habitsSummary,
      countdownsSummary: getSortedCountdownEntries(selectedDate).slice(0, 6),
      bookmarkedNews: (store.news || []).filter(function (n) { return n.bookmarked; }),
      bookmarkedEvents: (store.worldEvents || []).filter(function (e) { return e.bookmarked; })
    };
  }

  function renderMarkdown() {
    var opts = buildMarkdownOpts();
    dom.toggleYaml.checked = opts.includeYaml;
    dom.toggleBriefing.checked = opts.includeBriefing;
    dom.mdRaw.textContent = Markdown.generate(selectedDate, currentDay(), opts);
    dom.mdPreview.innerHTML = Markdown.renderPreviewHTML(selectedDate, currentDay(), opts);
    var isRaw = mdViewMode === 'raw';
    dom.mdRaw.classList.toggle('hidden', !isRaw);
    dom.mdPreview.classList.toggle('hidden', isRaw);
    document.querySelectorAll('.view-tab').forEach(function (b) { b.classList.toggle('active', b.dataset.mdView === mdViewMode); });
  }

  function appendToTodayNotes(line) {
    var todayDay = Storage.ensureDay(store, Storage.todayKey());
    var cur = (todayDay.reflection.notes || '').trim();
    todayDay.reflection.notes = cur ? (cur + '\n' + line) : line;
    persist();
    if (selectedDate === Storage.todayKey()) { renderMarkdown(); }
  }

  function addTaskToToday(title, priority) {
    var todayDay = Storage.ensureDay(store, Storage.todayKey());
    todayDay.tasks.unshift({ id: Storage.uid('t'), title: title, priority: priority || 'P1', est: 1, donePomos: 0, done: false, createdAt: Storage.todayKey() });
    persist(); renderHeader();
    if (selectedDate === Storage.todayKey()) { renderTodos(); renderMarkdown(); }
    if (activeView === 'cover') renderCoverView();
  }

  /* ========================================================================
     VIEW 2: Dual-Layer 3D Globe <-> 2D Flat Map World Events
     ======================================================================== */

  function syncRegionPills(regionKey) {
    document.querySelectorAll('.region-pill').forEach(function (b) {
      b.classList.toggle('active', b.dataset.region === regionKey);
    });
  }

  function initWorldStage() {
    if (!store.worldEvents || !store.worldEvents.length) store.worldEvents = World.createDefaultEvents();
    selectedEventId = store.worldEvents[0] ? store.worldEvents[0].id : null;

    dom.evInPreset.innerHTML = World.CITY_PRESETS.map(function (c, i) {
      return '<option value="' + i + '">' + c.name + ' (' + c.lat + ', ' + c.lng + ')</option>';
    }).join('');

    coverMiniGlobe = World.createMiniGlobe(dom.coverGlobeCanvas, function (ev) {
      openEventIn2DMap(ev);
    });
    coverMiniGlobe.setEvents(store.worldEvents);

    worldViewport = World.createViewport({
      globeCanvas: dom.worldGlobeCanvas,
      mapCanvas: dom.worldMapCanvas,
      tooltipEl: dom.worldTooltip,
      onSelectEvent: function (ev) {
        selectedEventId = ev.id;
        renderWorldSidebar();
      },
      onLayerChange: function (layer) {
        document.querySelectorAll('.layer-btn').forEach(function (btn) {
          var act = btn.dataset.layer === layer;
          btn.classList.toggle('active', act);
          btn.setAttribute('aria-selected', String(act));
        });
        dom.wrapAutoRotate.classList.toggle('hidden', layer !== 'globe');
        dom.worldStageHint.textContent = layer === 'globe'
          ? '拖拽旋转地球 · 点击任意事件信标直接跳转 2D 平面地图'
          : '已进入 2D 平面精准地图 · 点击坐标或上方区域切换视野';
      },
      onRegionChange: function (reg) {
        syncRegionPills(reg);
      }
    });
  }

  function extractDomain(url) {
    if (!url) return '';
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch (e) {
      return url;
    }
  }

  function openNewsDetailModal(item, mode) {
    if (!item || !dom.newsDetailDialog || !dom.newsDetailBody) return;
    var isGlobal = mode === 'global';
    var badgeText = '';
    var badgeStyle = '';
    if (isGlobal) {
      var catInfo = World.EVENT_CATEGORIES[item.category] || World.EVENT_CATEGORIES.geopolitics;
      badgeText = '全球新闻 · ' + catInfo.label;
      badgeStyle = 'background:' + World.getCategoryColor(item.category) + ';color:#fff';
    } else {
      var ch = News.normalizeChannel ? News.normalizeChannel(item.channel) : (item.channel || 'regional');
      var chInfo = News.CHANNELS[ch] || News.CHANNELS.regional;
      var sevTxt = item.severity === 'high' ? '🚨 突发 · ' : (item.severity === 'medium' ? '重点 · ' : '');
      badgeText = sevTxt + '国内事件 · ' + chInfo.label;
      badgeStyle = item.severity === 'high' ? 'background:#EA4335;color:#fff' : '';
    }

    dom.newsDetailBadge.textContent = badgeText;
    dom.newsDetailBadge.setAttribute('style', badgeStyle);
    dom.newsDetailTitle.textContent = isGlobal ? '全球新闻详情、建议与原文链接' : '国内事件详情与对应网站链接';

    var safeUrl = (item.url && /^https?:\/\//i.test(item.url)) ? item.url : '';
    var domain = extractDomain(safeUrl);
    var adviceText = isGlobal ? (World.generateAdvice ? World.generateAdvice(item) : (item.advice || '')) : '';

    var metaParts = [];
    if (isGlobal && item.location) metaParts.push('📍 ' + item.location);
    if (!isGlobal && item.province) metaParts.push('📍 ' + item.province);
    if (!isGlobal && item.mediaType) metaParts.push(item.mediaType === 'official' ? '官媒' : '第三方媒体');
    if (item.source) metaParts.push('来源：' + item.source);
    if (item.time) metaParts.push(item.time);
    if (isGlobal && item.impact) metaParts.push('影响度：' + item.impact);

    var html =
      '<div class="news-detail-meta mono">' + Markdown.escapeHtml(metaParts.join(' · ')) + '</div>' +
      '<h2 class="news-detail-headline">' + Markdown.escapeHtml(item.title || '') + '</h2>' +
      '<p class="news-detail-summary">' + Markdown.escapeHtml(item.summary || '暂无摘要，请点击下方对应网站链接查看完整正文。') + '</p>';

    if (isGlobal && adviceText) {
      html +=
        '<div class="world-advice-box">' +
          '<div class="world-advice-label">💡 关注与应对建议' + (item.adviceByAI ? ' <span class="advice-ai-tag">AI</span>' : '') + '</div>' +
          '<div class="world-advice-text">' + Markdown.escapeHtml(adviceText) + '</div>' +
        '</div>';
    }

    if (safeUrl) {
      html +=
        '<div class="news-url-box">' +
          '<div class="news-url-head">' +
            '<span class="news-url-label">🌐 对应网站链接' + (domain ? (' · ' + Markdown.escapeHtml(domain)) : '') + '</span>' +
            '<button type="button" class="btn-ghost btn-xs" id="btn-nd-copy-url">📋 复制链接</button>' +
          '</div>' +
          '<a class="news-url-link mono" href="' + Markdown.escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">' +
            Markdown.escapeHtml(safeUrl) + ' ↗' +
          '</a>' +
        '</div>';
    } else {
      html += '<div class="news-url-box news-url-empty">暂无原文链接（手动收录条目未填写网址）</div>';
    }

    html +=
      '<div class="news-detail-actions">' +
        (safeUrl ? '<a class="btn-primary btn-sm" href="' + Markdown.escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">🌐 直接打开原文网站 ↗</a>' : '') +
        '<button type="button" class="btn-secondary btn-sm" id="btn-nd-star">' + (item.bookmarked ? '★ 已收藏' : '☆ 收藏') + '</button>' +
        '<button type="button" class="btn-secondary btn-sm" id="btn-nd-todo">+ 加入待办</button>' +
        '<button type="button" class="btn-secondary btn-sm" id="btn-nd-note">✎ 摘录复盘</button>' +
      '</div>';

    dom.newsDetailBody.innerHTML = html;

    var copyBtn = $('btn-nd-copy-url');
    if (copyBtn && safeUrl) {
      copyBtn.addEventListener('click', function () {
        copyToClipboard(safeUrl, '已复制对应网站链接');
      });
    }
    var starBtn = $('btn-nd-star');
    if (starBtn) {
      starBtn.addEventListener('click', function () {
        item.bookmarked = !item.bookmarked;
        persist();
        starBtn.textContent = item.bookmarked ? '★ 已收藏' : '☆ 收藏';
        if (isGlobal) renderWorldSidebar(); else renderNewsView();
        renderCoverView();
        renderMarkdown();
        showToast(item.bookmarked ? '已收藏并纳入每日简报' : '已取消收藏', 'success');
      });
    }
    var todoBtn = $('btn-nd-todo');
    if (todoBtn) {
      todoBtn.addEventListener('click', function () {
        addTaskToToday((isGlobal ? '[全球新闻] ' : '[国内新闻] ') + item.title, 'P1');
        showToast('已加入今日待办清单', 'success');
      });
    }
    var noteBtn = $('btn-nd-note');
    if (noteBtn) {
      noteBtn.addEventListener('click', function () {
        var line = isGlobal
          ? ('- [全球新闻 · ' + (item.location || '国际') + '] ' + item.title + (adviceText ? ('｜建议：' + adviceText) : '') + (safeUrl ? (' (' + safeUrl + ')') : ''))
          : ('- [国内新闻 · ' + (item.source || '要闻') + '] ' + item.title + (safeUrl ? (' (' + safeUrl + ')') : ''));
        appendToTodayNotes(line);
        showToast('已摘录到今日复盘备注', 'success');
      });
    }

    if (!dom.newsDetailDialog.open) {
      dom.newsDetailDialog.showModal();
    }
  }

  function mergeFreshFeed(existingList, freshItems, isLivePrefixRe, limit) {
    var bookmarkedOrManual = (existingList || []).filter(function (it) {
      if (!it) return false;
      if (it.bookmarked) return true;
      var idStr = String(it.id || '');
      return !isLivePrefixRe.test(idStr) && !it.isLive;
    });
    var seenKeys = {};
    var merged = [];
    function titleKey(t) { return String(t || '').trim().toLowerCase().slice(0, 20); }

    (freshItems || []).forEach(function (it) {
      var k = titleKey(it.title);
      if (!k || seenKeys[k]) return;
      seenKeys[k] = true;
      // Preserve bookmark state if user already bookmarked this exact item
      var prev = bookmarkedOrManual.find(function (b) { return b.id === it.id || titleKey(b.title) === k; });
      if (prev && prev.bookmarked) it.bookmarked = true;
      merged.push(it);
    });
    bookmarkedOrManual.forEach(function (it) {
      var k = titleKey(it.title);
      if (!k || seenKeys[k]) return;
      seenKeys[k] = true;
      merged.push(it);
    });
    return limit ? merged.slice(0, Math.max(limit, bookmarkedOrManual.length + freshItems.length)) : merged;
  }

  function formatRefreshClock(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '';
    return String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0');
  }

  function refreshDomesticNews(isManual) {
    if (!News || !News.fetchDomesticNews) return Promise.resolve();
    var prevBtnText = dom.btnRefreshNews ? dom.btnRefreshNews.textContent : '';
    if (dom.btnRefreshNews) {
      dom.btnRefreshNews.disabled = true;
      if (isManual) dom.btnRefreshNews.textContent = '⏳ 刷新中...';
    }
    if (isManual && dom.newsStatusText) {
      dom.newsStatusText.textContent = '正在实时拉取澎湃、中新网、36氪、IT之家、少数派最新 20 条国内新闻...';
    }
    return News.fetchDomesticNews({ fresh: Boolean(isManual) }).then(function (res) {
      store.news = mergeFreshFeed(store.news, res.items, /^(cn_|nw_|hn_)/, 30);
      var nowTs = Date.now();
      try { localStorage.setItem('aether_cn_news_last_ts', String(nowTs)); } catch (e) {}
      persist();
      renderNewsView();
      renderCoverView();
      renderBriefStrip();
      if (isManual) {
        var srcTxt = res.sources.length ? ('（' + res.sources.slice(0, 4).join(' / ') + ' 等）') : '';
        showToast('已刷新 ' + res.items.length + ' 条国内每日新闻 ' + formatRefreshClock(nowTs) + srcTxt, 'success');
      }
    }).catch(function (err) {
      renderNewsView();
      if (isManual) {
        var reason = (err && err.message) ? ('（' + err.message + '）') : '';
        showToast('国内新闻刷新失败' + reason + '，继续展示本地 20 条资讯', 'warn');
      }
    }).finally(function () {
      if (dom.btnRefreshNews) {
        dom.btnRefreshNews.disabled = false;
        dom.btnRefreshNews.textContent = prevBtnText || '↻ 刷新国内 20 条';
      }
    });
  }

  function refreshGlobalNews(isManual) {
    if (!World || !World.fetchGlobalNews) return Promise.resolve();
    var prevBtnText = dom.btnRefreshWorld ? dom.btnRefreshWorld.textContent : '';
    if (dom.btnRefreshWorld) {
      dom.btnRefreshWorld.disabled = true;
      if (isManual) dom.btnRefreshWorld.textContent = '⏳ 刷新中...';
    }
    return World.fetchGlobalNews({ fresh: Boolean(isManual) }).then(function (res) {
      store.worldEvents = mergeFreshFeed(store.worldEvents, res.items, /^(gn_|ev_)/, 24);
      if (store.worldEvents.length && (!selectedEventId || /^(gn_def_|ev_)/.test(String(selectedEventId)) || !store.worldEvents.some(function (e) { return e.id === selectedEventId; }))) {
        selectedEventId = store.worldEvents[0].id;
      }
      var nowTs = Date.now();
      try { localStorage.setItem('aether_global_news_last_ts', String(nowTs)); } catch (e) {}
      persist();
      renderWorldView();
      renderCoverView();
      renderBriefStrip();
      if (isManual) {
        showToast('已刷新 ' + res.items.length + ' 条全球新闻与建议（' + formatRefreshClock(nowTs) + '）', 'success');
      }
    }).catch(function (err) {
      renderWorldView();
      if (isManual) {
        var reason = (err && err.message) ? ('（' + err.message + '）') : '';
        showToast('全球新闻刷新失败' + reason + '，继续展示本地全球新闻与建议', 'warn');
      }
    }).finally(function () {
      if (dom.btnRefreshWorld) {
        dom.btnRefreshWorld.disabled = false;
        dom.btnRefreshWorld.textContent = prevBtnText || '↻ 刷新全球新闻';
      }
    });
  }

  function renderWorldSidebar() {
    var allEvents = store.worldEvents || [];
    dom.worldCountBadge.textContent = String(allEvents.length);
    var filtered = allEvents.filter(function (e) { return eventCatFilter === 'all' || e.category === eventCatFilter; });
    if (worldViewport) worldViewport.setEvents(filtered);

    var selected = allEvents.find(function (e) { return e.id === selectedEventId; }) || filtered[0] || allEvents[0];
    if (selected) selectedEventId = selected.id;

    if (!selected) {
      dom.eventSpotlight.innerHTML = '<p class="md-muted">暂无全球新闻，点击右上角「↻ 刷新全球新闻」或「+ 录入新闻」。</p>';
    } else {
      var catInfo = World.EVENT_CATEGORIES[selected.category] || World.EVENT_CATEGORIES.geopolitics;
      var latStr = selected.lat >= 0 ? selected.lat.toFixed(2) + '°N' : Math.abs(selected.lat).toFixed(2) + '°S';
      var lngStr = selected.lng >= 0 ? selected.lng.toFixed(2) + '°E' : Math.abs(selected.lng).toFixed(2) + '°W';
      var curLayer = worldViewport ? worldViewport.getLayer() : 'globe';
      var adviceText = World.generateAdvice ? World.generateAdvice(selected) : (selected.advice || '');
      var safeUrl = (selected.url && /^https?:\/\//i.test(selected.url)) ? selected.url : '';
      var domain = extractDomain(safeUrl);

      dom.eventSpotlight.innerHTML =
        '<div class="spot-top"><div class="spot-meta">' +
          '<span class="panel-badge" style="background:' + World.getCategoryColor(selected.category) + ';color:#fff">' + Markdown.escapeHtml(catInfo.label) + '</span>' +
          '<span class="spot-coord mono">' + Markdown.escapeHtml(selected.location) + ' · ' + latStr + ', ' + lngStr + '</span>' +
          (selected.source ? '<span class="spot-source">' + Markdown.escapeHtml(selected.source) + '</span>' : '') +
          '<span class="spot-impact">影响：' + Markdown.escapeHtml(selected.impact || '中') + '</span>' +
        '</div></div>' +
        '<div class="spot-title">' + Markdown.escapeHtml(selected.title) + '</div>' +
        '<div class="spot-desc">' + Markdown.escapeHtml(selected.summary) + '</div>' +
        (adviceText
          ? '<div class="world-advice-box"><div class="world-advice-label">💡 应对与关注建议' + (selected.adviceByAI ? ' <span class="advice-ai-tag">AI</span>' : '') + '</div><div class="world-advice-text">' + Markdown.escapeHtml(adviceText) + '</div></div>'
          : '') +
        (safeUrl
          ? '<div class="news-url-box spot-url-box">' +
              '<div class="news-url-head">' +
                '<span class="news-url-label">🌐 对应网站' + (domain ? (' · ' + Markdown.escapeHtml(domain)) : '') + '</span>' +
                '<button type="button" class="btn-ghost btn-xs" id="btn-spot-copy-url">📋 复制</button>' +
              '</div>' +
              '<a class="news-url-link mono" href="' + Markdown.escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + Markdown.escapeHtml(safeUrl) + ' ↗</a>' +
            '</div>'
          : '') +
        '<div class="spot-actions">' +
          (safeUrl ? '<a class="btn-primary btn-xs" href="' + Markdown.escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">🌐 打开原文 ↗</a>' : '') +
          '<button type="button" class="btn-secondary btn-xs" id="btn-spot-switch-layer">' + (curLayer === 'globe' ? '🗺️ 2D 地图定位' : '🌐 3D 地球总览') + '</button>' +
          '<button type="button" class="btn-secondary btn-xs" id="btn-spot-star">' + (selected.bookmarked ? '★ 已纳入简报' : '☆ 纳入简报') + '</button>' +
          '<button type="button" class="btn-secondary btn-xs" id="btn-spot-note">✎ 摘录复盘</button>' +
          '<button type="button" class="btn-ghost btn-xs" id="btn-spot-del">删除</button>' +
        '</div>';

      var spotCopyBtn = $('btn-spot-copy-url');
      if (spotCopyBtn && safeUrl) {
        spotCopyBtn.addEventListener('click', function () {
          copyToClipboard(safeUrl, '已复制全球新闻原文链接');
        });
      }
      $('btn-spot-switch-layer').addEventListener('click', function () {
        if (!worldViewport) return;
        if (worldViewport.getLayer() === 'globe') {
          worldViewport.jumpTo2DForEvent(selected);
        } else {
          worldViewport.setLayer('globe');
          worldViewport.selectEvent(selected.id, false);
        }
        renderWorldSidebar();
      });
      $('btn-spot-star').addEventListener('click', function () {
        selected.bookmarked = !selected.bookmarked; persist(); renderWorldSidebar(); renderMarkdown();
        showToast(selected.bookmarked ? '已纳入每日 Markdown 简报附注' : '已取消简报标记', 'success');
      });
      $('btn-spot-note').addEventListener('click', function () {
        appendToTodayNotes('- [全球新闻 · ' + selected.location + '] ' + selected.title + (adviceText ? ('｜建议：' + adviceText) : '') + (safeUrl ? (' (' + safeUrl + ')') : ''));
        showToast('已摘录到今日复盘备注', 'success');
      });
      $('btn-spot-del').addEventListener('click', function () {
        store.worldEvents = store.worldEvents.filter(function (x) { return x.id !== selected.id; });
        selectedEventId = store.worldEvents[0] ? store.worldEvents[0].id : null;
        persist(); renderWorldView(); renderBriefStrip(); renderMarkdown();
      });
    }

    dom.worldEventList.innerHTML = '';
    filtered.forEach(function (ev, idx) {
      var li = document.createElement('li');
      li.className = 'event-row' + (ev.id === selectedEventId ? ' selected' : '');
      var color = World.getCategoryColor(ev.category);
      var advicePreview = World.generateAdvice ? World.generateAdvice(ev) : (ev.advice || '');
      var hasUrl = ev.url && /^https?:\/\//i.test(ev.url);
      li.innerHTML =
        '<span class="event-num" style="background:' + color + '">' + (idx + 1) + '</span>' +
        '<div class="event-row-body">' +
          '<div class="event-row-head"><span class="event-loc">' + Markdown.escapeHtml(ev.location) + (ev.source ? (' · ' + Markdown.escapeHtml(ev.source)) : '') + (ev.bookmarked ? ' ★' : '') + '</span><span class="event-time mono">' + Markdown.escapeHtml(ev.time || '') + '</span></div>' +
          '<div class="event-row-title">' + Markdown.escapeHtml(ev.title) + '</div>' +
          (advicePreview ? '<div class="event-row-advice">💡 ' + Markdown.escapeHtml(advicePreview) + '</div>' : '') +
          '<div class="event-row-foot">' +
            '<span class="event-row-coord mono">' + (hasUrl ? ('🔗 ' + Markdown.escapeHtml(extractDomain(ev.url))) : '点击定位地图') + '</span>' +
            '<button type="button" class="btn-ghost btn-xs event-open-detail" data-act="detail">详情与链接 ↗</button>' +
          '</div>' +
        '</div>';
      li.querySelector('[data-act="detail"]').addEventListener('click', function (e) {
        e.stopPropagation();
        selectedEventId = ev.id;
        renderWorldSidebar();
        openNewsDetailModal(ev, 'global');
      });
      li.addEventListener('click', function () {
        selectedEventId = ev.id;
        if (worldViewport) worldViewport.jumpTo2DForEvent(ev);
        renderWorldSidebar();
      });
      dom.worldEventList.appendChild(li);
    });
  }

  function renderWorldView() {
    renderWorldSidebar();
    if (worldViewport && selectedEventId) worldViewport.selectEvent(selectedEventId, false);
  }

  /* ========================================================================
     VIEW 3: China Domestic Daily News (20 Items + Click to View Website URL)
     ======================================================================== */

  function renderNewsView() {
    var list = store.news || [];
    var kw = newsSearch.trim().toLowerCase();
    var filtered = list.filter(function (item) {
      var ch = News.normalizeChannel ? News.normalizeChannel(item.channel) : item.channel;
      if (newsChannel === 'bookmarked' && !item.bookmarked) return false;
      if (newsChannel !== 'all' && newsChannel !== 'bookmarked' && ch !== newsChannel) return false;
      if (kw) {
        var mediaLabel = item.mediaType === 'thirdparty' ? '第三方' : '官媒';
        var hay = ((item.title || '') + ' ' + (item.summary || '') + ' ' + (item.source || '') + ' ' + (item.province || '') + ' ' + mediaLabel).toLowerCase();
        if (hay.indexOf(kw) === -1) return false;
      }
      return true;
    });

    var limit = (News && News.DISPLAY_LIMIT) || 20;
    var visible = (newsChannel === 'all' && !kw) ? filtered.slice(0, limit) : filtered;
    var highCount = visible.filter(function (x) { return x.severity === 'high'; }).length;

    var lastNewsTs = 0;
    try { lastNewsTs = Number(localStorage.getItem('aether_cn_news_last_ts') || 0); } catch (e) {}
    var lastClock = formatRefreshClock(lastNewsTs);
    dom.newsStatusText.textContent = '国内突发与重点事件 · 共 ' + visible.length + ' 条' +
      (highCount > 0 ? ('（含 ' + highCount + ' 条高关注突发）') : '') +
      (lastClock ? (' · 最近刷新 ' + lastClock) : '') +
      ' · 官媒 + 第三方联合追踪（点击卡片直达原文）';
    dom.newsGrid.innerHTML = '';
    if (!visible.length) {
      dom.newsGrid.innerHTML = '<div class="todo-empty" style="grid-column:1/-1"><span class="mono">NO NEWS</span>当前筛选或搜索条件下暂无国内事件</div>';
      return;
    }

    visible.forEach(function (item, idx) {
      var ch = News.normalizeChannel ? News.normalizeChannel(item.channel) : (item.channel || 'regional');
      var chInfo = News.CHANNELS[ch] || News.CHANNELS.regional;
      var safeUrl = (item.url && /^https?:\/\//i.test(item.url)) ? item.url : '';
      var domain = extractDomain(safeUrl);
      var rankStr = idx + 1 < 10 ? ('0' + (idx + 1)) : String(idx + 1);
      var prov = item.province || '全国';
      var isOfficial = item.mediaType !== 'thirdparty';
      var sevHtml = item.severity === 'high'
        ? '<span class="news-sev-badge sev-high">🚨 突发</span>'
        : (item.severity === 'medium' ? '<span class="news-sev-badge sev-medium">重点</span>' : '');
      var mediaHtml = isOfficial
        ? '<span class="news-media-badge media-official">官媒</span>'
        : '<span class="news-media-badge media-thirdparty">第三方</span>';

      var card = document.createElement('article');
      card.className = 'news-card news-card-clickable' + (item.severity === 'high' ? ' news-card-high' : '');
      card.dataset.ch = ch;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.innerHTML =
        '<div class="news-card-head">' +
          '<div class="news-head-left">' +
            '<span class="news-rank-badge mono">' + rankStr + '</span>' +
            sevHtml +
            '<span class="news-ch-tag">' + Markdown.escapeHtml(chInfo.label) + '</span>' +
            '<span class="news-prov-tag">📍 ' + Markdown.escapeHtml(prov) + '</span>' +
          '</div>' +
          '<span class="news-meta mono">' + mediaHtml + ' ' + Markdown.escapeHtml(item.source || '') + ' · ' + Markdown.escapeHtml(item.time || '') + '</span>' +
        '</div>' +
        '<h3 class="news-title">' + Markdown.escapeHtml(item.title) + '</h3>' +
        '<p class="news-summary">' + Markdown.escapeHtml(item.summary) + '</p>' +
        '<div class="news-card-footer"><div class="news-act-group">' +
          '<button type="button" class="news-act' + (item.bookmarked ? ' starred' : '') + '" data-act="star">' + (item.bookmarked ? '★ 已收藏' : '☆ 收藏') + '</button>' +
          '<button type="button" class="news-act" data-act="todo">+ 待办</button>' +
          '<button type="button" class="news-act" data-act="note">✎ 复盘</button>' +
        '</div>' +
        '<button type="button" class="news-act news-act-link" data-act="detail">' + (domain ? ('🔗 ' + Markdown.escapeHtml(domain)) : '查看链接 ↗') + '</button>' +
        '</div>';

      card.addEventListener('click', function () {
        openNewsDetailModal(item, 'domestic');
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openNewsDetailModal(item, 'domestic');
        }
      });
      card.querySelector('[data-act="detail"]').addEventListener('click', function (e) {
        e.stopPropagation();
        openNewsDetailModal(item, 'domestic');
      });
      card.querySelector('[data-act="star"]').addEventListener('click', function (e) {
        e.stopPropagation();
        item.bookmarked = !item.bookmarked; persist(); renderNewsView(); renderCoverView(); renderMarkdown();
        showToast(item.bookmarked ? '已收藏，同步纳入每日 Markdown 简报' : '已取消收藏');
      });
      card.querySelector('[data-act="todo"]').addEventListener('click', function (e) {
        e.stopPropagation();
        addTaskToToday('[' + prov + ' · ' + chInfo.label + '] ' + item.title, item.severity === 'high' ? 'P0' : 'P1');
        showToast('已加入今日待办清单', 'success');
      });
      card.querySelector('[data-act="note"]').addEventListener('click', function (e) {
        e.stopPropagation();
        appendToTodayNotes('- [' + prov + ' · ' + chInfo.label + '] ' + item.title + (safeUrl ? (' (' + safeUrl + ')') : ''));
        showToast('已摘录到今日复盘备注', 'success');
      });
      dom.newsGrid.appendChild(card);
    });
  }

  /* ========================================================================
     VIEW 4: Authentic Old Almanac + Hourly/12-Shichen Yi-Ji + On This Day
     ======================================================================== */

  function renderHourlyGrid(alm) {
    var nowHour = new Date().getHours();
    var isToday = selectedDate === Storage.todayKey();
    var curShichenIdx = Almanac.getShichenIndexForHour(nowHour);

    document.querySelectorAll('.hourly-tab').forEach(function (b) {
      var act = b.dataset.hmode === hourlyViewMode;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });

    dom.hourlyGrid.innerHTML = '';
    var list = hourlyViewMode === '24h' ? alm.hourly24 : alm.shichen;
    var activeCardEl = null;

    list.forEach(function (item) {
      var isNow = isToday && (hourlyViewMode === '24h' ? item.hour === nowHour : item.idx === curShichenIdx);
      var card = document.createElement('div');
      card.className = 'hour-card' + (item.auspicious ? '' : ' inauspicious') + (isNow ? ' current-hour' : '');
      var timeStr = hourlyViewMode === '24h' ? item.timeLabel : (item.name + ' ' + item.range);
      var subStr = hourlyViewMode === '24h'
        ? (item.shichenName + '·' + item.period + ' · ' + item.ganzhi + ' · ' + item.god + ' · ' + item.clash)
        : (item.period + ' · ' + item.ganzhi + ' · ' + item.god + ' · ' + item.clash);

      card.innerHTML =
        '<div class="hour-card-head">' +
          '<span class="hour-time-lbl mono">' + Markdown.escapeHtml(timeStr) + (isNow ? '<span class="hour-now-tag">当前</span>' : '') + '</span>' +
          '<span class="hour-luck' + (item.auspicious ? '' : ' bad') + '">' + Markdown.escapeHtml(item.god + '·' + item.luckLabel) + '</span>' +
        '</div>' +
        '<div class="hour-sub">' + Markdown.escapeHtml(subStr) + '</div>' +
        '<div class="hour-line"><strong class="hl-yi">宜</strong>' + Markdown.escapeHtml(item.yi.slice(0, 4).join('、')) + '</div>' +
        '<div class="hour-line"><strong class="hl-ji">忌</strong>' + Markdown.escapeHtml(item.ji.slice(0, 3).join('、')) + '</div>';

      dom.hourlyGrid.appendChild(card);
      if (isNow) activeCardEl = card;
    });

    if (activeCardEl && activeView === 'almanac') {
      setTimeout(function () {
        if (activeCardEl.scrollIntoView) activeCardEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 60);
    }
  }

  function renderAlmanacView() {
    var alm = Almanac.computeAlmanac(selectedDate);
    dom.almYm.textContent = alm.solar.year + '年' + alm.solar.month + '月';
    dom.almDay.textContent = Storage.pad2(alm.solar.day);
    dom.almWeek.textContent = Storage.getWeekdayZh(selectedDate) + ' · ' + alm.solar.constellation;
    dom.almLunarMain.textContent = alm.lunar.fullStr;
    dom.almDutyGod.textContent = alm.dutyGod.dayType + ' · ' + alm.dutyGod.name;
    dom.almGanzhi.textContent = alm.ganzhi.year + '(' + alm.lunar.zodiac + ') · ' + alm.ganzhi.month + ' · ' + alm.ganzhi.day;

    if (alm.solarTerm.todayTerm) dom.almTerm.textContent = '今日节气 · ' + alm.solarTerm.todayTerm;
    else if (alm.solarTerm.nextTerm) dom.almTerm.textContent = '距「' + alm.solarTerm.nextTerm.name + '」还有 ' + alm.solarTerm.nextTerm.daysLeft + ' 天（' + alm.solarTerm.nextTerm.dateStr + '）';

    dom.almYi.innerHTML = alm.yi.map(function (w) { return '<span class="yiji-tag">' + Markdown.escapeHtml(w) + '</span>'; }).join('');
    dom.almJi.innerHTML = alm.ji.map(function (w) { return '<span class="yiji-tag">' + Markdown.escapeHtml(w) + '</span>'; }).join('');

    dom.almJianchu.textContent = alm.jianchu;
    dom.almNayin.textContent = alm.nayin;
    dom.almMansion.textContent = alm.mansion;
    dom.almClash.textContent = alm.clash;
    dom.almDirs.textContent = '财神' + alm.directions.cai + ' · 喜神' + alm.directions.xi + ' · 福神' + alm.directions.fu;
    dom.almTaishen.textContent = alm.taishen;
    dom.almJishen.textContent = alm.jishen;
    dom.almXiongshen.textContent = alm.xiongshen;
    dom.almPengzu.textContent = alm.pengzu;
    dom.almTip.textContent = alm.tip;

    renderHourlyGrid(alm);
    renderHistoryTimeline();
  }

  function renderHistoryTimeline() {
    dom.historyMmddBadge.textContent = selectedDate.slice(5, 10);
    dom.historySourceTag.textContent = historySource === 'live' ? '在线维基同步' : '本地精选库';
    var catNames = { tech: '科技', history: '历史', culture: '人文' };
    var filtered = (historyItems || []).filter(function (h) { return historyCatFilter === 'all' || h.category === historyCatFilter; });

    dom.historyTimeline.innerHTML = '';
    if (!filtered.length) {
      dom.historyTimeline.innerHTML = '<div class="todo-empty"><span class="mono">NO RECORDS</span>该分类下暂无历史记录，可切换「全部」或点击「联网同步」</div>';
      return;
    }

    filtered.forEach(function (h) {
      var el = document.createElement('article');
      el.className = 'hist-item'; el.dataset.cat = h.category || 'history';
      el.innerHTML =
        '<div class="hist-year-col"><span class="hist-year mono">' + Markdown.escapeHtml(String(h.year)) + '</span><span class="hist-cat-lbl">' + Markdown.escapeHtml(catNames[h.category] || '历史') + '</span></div>' +
        '<div class="hist-body"><h3 class="hist-title">' + Markdown.escapeHtml(h.title) + '</h3><p class="hist-desc">' + Markdown.escapeHtml(h.desc) + '</p>' +
        '<div class="hist-foot"><button type="button" class="news-act" data-h-note>✎ 摘录复盘</button>' +
        (h.url ? '<a class="news-act" href="' + Markdown.escapeHtml(h.url) + '" target="_blank" rel="noopener noreferrer">维基词条 ↗</a>' : '') + '</div></div>';
      el.querySelector('[data-h-note]').addEventListener('click', function () {
        appendToTodayNotes('- [历史上今天 · ' + h.year + '年] ' + h.title);
        showToast('已摘录历史事件到复盘备注', 'success');
      });
      dom.historyTimeline.appendChild(el);
    });
  }

  function loadHistoryForDate(dateKey, tryLive) {
    historyItems = Almanac.getOfflineHistory(dateKey);
    historySource = 'offline';
    renderBriefStrip();
    if (activeView === 'cover') renderCoverView();
    if (activeView === 'almanac') renderHistoryTimeline();

    if (tryLive) {
      Almanac.fetchLiveHistory(dateKey).then(function (res) {
        if (dateKey !== selectedDate) return;
        historyItems = res.items; historySource = res.source;
        renderBriefStrip();
        if (activeView === 'cover') renderCoverView();
        if (activeView === 'almanac') renderHistoryTimeline();
        showToast(res.source === 'live' ? '已同步中文维基「历史上的今天」' : '离线或接口不可达，使用本地精选库', res.source === 'live' ? 'success' : '');
      });
    }
  }

  /* ========================================================================
     Header, Export & Master Render
     ======================================================================== */

  function renderHeader() {
    var today = Storage.todayKey();
    dom.dateLabel.textContent = selectedDate;
    dom.weekdayLabel.textContent = Storage.getWeekdayEn(selectedDate);
    dom.datePicker.value = selectedDate;
    dom.btnJumpToday.classList.toggle('hidden', selectedDate === today);
    dom.btnClearDemo.classList.toggle('hidden', !store.isDemo);

    var stats = Markdown.computeStats(currentDay());
    dom.kpiFocusMins.textContent = stats.focusMinutes + 'm';
    dom.kpiPomodoros.textContent = String(stats.pomodoros);
    dom.kpiCompletion.textContent = stats.doneTasks + '/' + stats.totalTasks + (stats.totalTasks ? ' · ' + stats.rate + '%' : '');
  }

  function selectDate(dateKey) {
    if (!dateKey) return;
    selectedDate = dateKey;
    Storage.ensureDay(store, selectedDate);
    loadHistoryForDate(selectedDate, false);
    renderAll();
  }

  function renderAll() {
    renderHeader();
    renderBriefStrip();
    renderTimer();
    renderLockedTarget();
    renderRollover();
    renderTodos();
    renderHabits();
    renderCountdowns();
    renderCoverIncomeBar(false);
    renderMarkdown();
    if (activeView === 'cover') renderCoverView();
    if (activeView === 'world') renderWorldView();
    if (activeView === 'news') renderNewsView();
    if (activeView === 'almanac') renderAlmanacView();
    if (activeView === 'food') renderFoodView(false);
    if (activeView === 'rates') renderRatesView();
    if (Food) {
      var curSlot = Food.getCurrentSlot();
      if (dom.navFoodLabel) dom.navFoodLabel.textContent = curSlot.title;
    }
  }

  /* ========================================================================
     VIEW 5: "今日吃什么" Wheel, Time Slots, 3-Meal Check-In & Private Menu
     ======================================================================== */

  function getActiveFoodContext() {
    var slot = Food.getCurrentSlot();
    if (foodMealMode === 'auto') {
      return {
        mealKey: slot.key,
        title: slot.title,
        autoText: '当前自动时段：' + slot.label + '（' + slot.range + '）',
        targetMeal: slot.targetMeal
      };
    }
    var titles = { breakfast: '早上吃什么', lunch: '中午吃什么', dinner: '晚上吃什么', all: '今天吃什么' };
    return {
      mealKey: foodMealMode,
      title: titles[foodMealMode] || '今天吃什么',
      autoText: '手动切换餐段：' + (Food.MEAL_LABELS[foodMealMode] || '全天'),
      targetMeal: foodMealMode === 'all' ? slot.targetMeal : foodMealMode
    };
  }

  function recordMeal(dish, mealKeyOverride) {
    if (!dish) return;
    var ctx = getActiveFoodContext();
    var slotKey = mealKeyOverride || ctx.targetMeal || 'lunch';
    var day = currentDay();
    if (!day.meals) day.meals = { breakfast: null, lunch: null, dinner: null };
    day.meals[slotKey] = { name: dish.name, id: dish.id, at: formatHHMM(new Date()) };
    persist();
    renderFoodView(false);
    renderCoverFoodCard();
    renderMarkdown();
    var cnSlot = slotKey === 'breakfast' ? '早餐' : (slotKey === 'lunch' ? '午餐' : '晚餐');
    showToast('已打卡今日' + cnSlot + '：' + dish.name, 'success');
  }

  function renderFoodResult(dish) {
    foodPickedDish = dish;
    if (!dish) {
      dom.foodResBadge.textContent = '今日推荐';
      dom.foodResTags.innerHTML = '';
      dom.foodResName.textContent = '点击转盘中心 GO 或「启动转盘」帮你决定！';
      dom.foodResNote.textContent = '系统会自动降低近 3 天已吃过菜品的权重，防连吃不腻。';
      dom.foodResBtns.classList.add('hidden');
      return;
    }
    var ctx = getActiveFoodContext();
    var targetLabel = ctx.targetMeal === 'breakfast' ? '早餐' : (ctx.targetMeal === 'lunch' ? '午餐' : '晚餐');
    dom.foodResBadge.textContent = '天选' + targetLabel;
    dom.foodResTags.innerHTML = (dish.tags || []).map(function (t) {
      var lbl = (Food.SCENE_TAGS[t] && Food.SCENE_TAGS[t].label) || t;
      return '<span class="food-mini-tag">' + Markdown.escapeHtml(lbl) + '</span>';
    }).join('');
    dom.foodResName.textContent = dish.name;
    dom.foodResNote.textContent = dish.note || '今天就吃这顿，开心最重要！';
    dom.btnFoodConfirm.textContent = '✓ 就吃这个！（记入今日' + targetLabel + '）';
    dom.foodResBtns.classList.remove('hidden');
  }

  function refreshFoodWheel(reshuffle) {
    if (!Food || !foodWheel) return;
    var ctx = getActiveFoodContext();
    var candidates = Food.getFilteredDishes(store.food, ctx.mealKey, foodTagFilter, '', false);
    var recent = Food.getRecentEatenNames(store, Storage.todayKey());
    if (reshuffle || !foodWheel.getSlices().length) {
      var slices = Food.sampleWheelSlices(candidates, recent, 10);
      foodWheel.setSlices(slices);
    } else {
      foodWheel.draw();
    }
  }

  function renderFoodView(reshuffleWheel) {
    if (!Food) return;
    var ctx = getActiveFoodContext();
    dom.foodPageTitle.textContent = ctx.title;
    dom.foodAutoTag.textContent = ctx.autoText;

    document.querySelectorAll('.meal-tab').forEach(function (b) {
      var act = b.dataset.meal === foodMealMode;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });
    document.querySelectorAll('.food-tag-pill').forEach(function (b) {
      b.classList.toggle('active', b.dataset.ftag === foodTagFilter);
    });

    // Today's 3 Meals Log
    var meals = currentDay().meals || {};
    [['breakfast', dom.mealLogBreakfast], ['lunch', dom.mealLogLunch], ['dinner', dom.mealLogDinner]].forEach(function (pair) {
      var key = pair[0], el = pair[1];
      var rec = meals[key];
      var clrBtn = document.querySelector('[data-clear-meal="' + key + '"]');
      if (rec && rec.name) {
        el.textContent = rec.name;
        el.classList.remove('empty');
        if (clrBtn) clrBtn.classList.remove('hidden');
      } else {
        el.textContent = '未记录';
        el.classList.add('empty');
        if (clrBtn) clrBtn.classList.add('hidden');
      }
    });

    // Dish Library
    var blockedSet = {};
    (store.food.blockedIds || []).forEach(function (id) { blockedSet[id] = true; });
    dom.foodBlockedCount.textContent = String((store.food.blockedIds || []).length);

    var list = Food.getFilteredDishes(store.food, ctx.mealKey, foodTagFilter, foodSearch, foodShowBlocked);
    var recentMap = Food.getRecentEatenNames(store, Storage.todayKey());
    dom.foodCountBadge.textContent = String(list.length);

    dom.foodDishList.innerHTML = '';
    if (!list.length) {
      dom.foodDishList.innerHTML = '<li class="todo-empty"><span class="mono">NO DISHES</span>当前筛选下暂无菜品，可切换标签或点击「+ 添加私房菜」</li>';
    } else {
      list.forEach(function (dish) {
        var isBlocked = Boolean(blockedSet[dish.id]);
        var isRecent = Boolean(recentMap[dish.name]);
        var li = document.createElement('li');
        li.className = 'dish-row' + (isRecent ? ' recent' : '') + (isBlocked ? ' blocked' : '');

        var badges = '';
        if (dish.custom) badges += '<span class="dish-badge custom">私房</span>';
        if (isRecent) badges += '<span class="dish-badge recent">近3日吃过</span>';
        (dish.tags || []).slice(0, 2).forEach(function (t) {
          var lbl = Food.SCENE_TAGS[t] ? Food.SCENE_TAGS[t].label : t;
          badges += '<span class="food-mini-tag">' + Markdown.escapeHtml(lbl) + '</span>';
        });

        li.innerHTML =
          '<div class="dish-info">' +
            '<div class="dish-name-row"><span class="dish-name">' + Markdown.escapeHtml(dish.name) + '</span>' + badges + '</div>' +
            '<div class="dish-note">' + Markdown.escapeHtml(dish.note || '') + '</div>' +
          '</div>' +
          '<div class="dish-actions">' +
            (isBlocked
              ? '<button type="button" class="btn-secondary btn-xs" data-act="unblock">恢复</button>'
              : '<button type="button" class="btn-blue-soft btn-xs" data-act="eat">就吃这个</button><button type="button" class="btn-ghost btn-xs" data-act="block" title="屏蔽忌口">屏蔽</button>') +
            (dish.custom ? '<button type="button" class="btn-ghost btn-xs" data-act="del" title="删除私房菜">删</button>' : '') +
          '</div>';

        var eatBtn = li.querySelector('[data-act="eat"]');
        if (eatBtn) eatBtn.addEventListener('click', function () { recordMeal(dish); renderFoodResult(dish); });

        var blockBtn = li.querySelector('[data-act="block"]');
        if (blockBtn) blockBtn.addEventListener('click', function () {
          if (store.food.blockedIds.indexOf(dish.id) === -1) store.food.blockedIds.push(dish.id);
          persist(); renderFoodView(true); showToast('已屏蔽忌口：' + dish.name);
        });

        var unblockBtn = li.querySelector('[data-act="unblock"]');
        if (unblockBtn) unblockBtn.addEventListener('click', function () {
          store.food.blockedIds = store.food.blockedIds.filter(function (id) { return id !== dish.id; });
          persist(); renderFoodView(true); showToast('已恢复菜品：' + dish.name, 'success');
        });

        var delBtn = li.querySelector('[data-act="del"]');
        if (delBtn) delBtn.addEventListener('click', function () {
          store.food.customDishes = store.food.customDishes.filter(function (d) { return d.id !== dish.id; });
          persist(); renderFoodView(true); showToast('已删除私房菜');
        });

        dom.foodDishList.appendChild(li);
      });
    }

    refreshFoodWheel(reshuffleWheel);
  }

  function initFoodModule() {
    if (!Food || !dom.foodWheelCanvas) return;
    foodWheel = Food.createWheel(dom.foodWheelCanvas, function (winner) {
      if (store.settings.soundChime) AudioEngine.playChime('breakDone');
      renderFoodResult(winner);
      showToast('转盘选中：' + winner.name, 'success');
    });
    foodWheel.onCanvasClick(function () {
      var recent = Food.getRecentEatenNames(store, Storage.todayKey());
      foodWheel.spin(recent);
    });
  }

  /* ========================================================================
     To-Do Add/Edit Modal & Multi-Channel Strong Reminder Alert
     ======================================================================== */

  function openTodoModal(task, dateKey) {
    var isEdit = Boolean(task);
    dom.todoModalTitle.textContent = isEdit ? '编辑待办与提醒' : '新增待办事项';
    dom.tdInId.value = isEdit ? task.id : '';
    dom.tdInOrigDate.value = isEdit ? (dateKey || selectedDate) : '';
    dom.tdInTitle.value = isEdit ? task.title : '';
    dom.tdInDate.value = isEdit ? (task.dueDate || dateKey || selectedDate) : selectedDate;
    dom.tdInTime.value = isEdit ? (task.dueTime || '') : '';
    dom.tdInLead.value = isEdit ? String(task.leadMin || 0) : '0';
    dom.tdInPrio.value = isEdit ? (task.priority || 'P1') : newTaskPriority;
    dom.tdInEst.value = isEdit ? String(task.est || 2) : String(newTaskEst);

    var ch = (isEdit && task.channels) ? task.channels : { popup: true, sound: true, notify: false, email: false };
    dom.tdChPopup.checked = Boolean(ch.popup);
    dom.tdChSound.checked = Boolean(ch.sound);
    dom.tdChNotify.checked = Boolean(ch.notify);
    dom.tdChEmail.checked = Boolean(ch.email);
    dom.tdInNote.value = isEdit ? (task.note || '') : '';

    dom.todoModal.showModal();
    setTimeout(function () { dom.tdInTitle.focus(); }, 40);
  }

  function readTodoModalDraft() {
    return {
      id: dom.tdInId.value || Storage.uid('t'),
      title: dom.tdInTitle.value.trim(),
      dueDate: dom.tdInDate.value || selectedDate,
      dueTime: dom.tdInTime.value || '',
      leadMin: Number(dom.tdInLead.value) || 0,
      priority: dom.tdInPrio.value || 'P1',
      est: Math.max(1, Math.min(12, Number(dom.tdInEst.value) || 2)),
      channels: {
        popup: dom.tdChPopup.checked,
        sound: dom.tdChSound.checked,
        notify: dom.tdChNotify.checked,
        email: dom.tdChEmail.checked
      },
      note: dom.tdInNote.value.trim()
    };
  }

  function handleReminderFire(task, dateKey) {
    activeAlertTask = task;
    activeAlertDateKey = dateKey;
    persist(); // persists remindedKey so other synced devices don't duplicate alerts

    var ch = task.channels || {};
    if (ch.sound && Reminder) Reminder.startRepeatingChime();
    if (ch.notify && Reminder) Reminder.sendBrowserNotification(task, dateKey);

    dom.remAlertEmailStatus.classList.add('hidden');
    dom.remAlertEmailStatus.classList.remove('warn');

    if (ch.email && Sync) {
      var targetEmail = (store.settings.notifyEmail || '').trim();
      if (!targetEmail) {
        dom.remAlertEmailStatus.textContent = '⚠ 已勾选邮件提醒，但尚未在系统设置中填写收件邮箱';
        dom.remAlertEmailStatus.classList.remove('hidden');
        dom.remAlertEmailStatus.classList.add('warn');
      } else {
        dom.remAlertEmailStatus.textContent = '📧 正在向 ' + targetEmail + ' 发送提醒邮件...';
        dom.remAlertEmailStatus.classList.remove('hidden');
        Sync.sendReminderEmail({
          to: targetEmail,
          title: task.title,
          dueDate: task.dueDate || dateKey,
          dueTime: task.dueTime || '',
          priority: task.priority || 'P1',
          note: task.note || ''
        }).then(function () {
          dom.remAlertEmailStatus.textContent = '📧 已发送提醒邮件至 ' + targetEmail;
        }).catch(function (err) {
          dom.remAlertEmailStatus.textContent = '⚠ 邮件发送未成功：' + err.message;
          dom.remAlertEmailStatus.classList.add('warn');
        });
      }
    }

    if (ch.popup || ch.sound || ch.email) {
      dom.remAlertPrio.textContent = task.priority || 'P1';
      dom.remAlertMeta.textContent = '待办定时提醒 · ' + (task.dueDate || dateKey) + (task.dueTime ? (' ' + task.dueTime) : '');
      dom.remAlertTitle.textContent = task.title;
      if (task.note) {
        dom.remAlertNote.textContent = task.note;
        dom.remAlertNote.classList.remove('hidden');
      } else {
        dom.remAlertNote.classList.add('hidden');
      }
      if (!dom.remAlertDialog.open) {
        dom.remAlertDialog.showModal();
      }
    } else {
      showToast('⏰ 待办提醒：' + task.title, 'warn');
    }
  }

  function closeReminderAlert() {
    if (Reminder) Reminder.stopRepeatingChime();
    if (dom.remAlertDialog.open) dom.remAlertDialog.close();
    activeAlertTask = null;
    activeAlertDateKey = null;
  }

  /* ========================================================================
     VIEW 6: Real-Time Fiat & Crypto CNY Rates Ticker & Bidirectional Converter
     ======================================================================== */

  function applyRatesColorMode() {
    var mode = store.settings.ratesColorMode === 'intl' ? 'intl' : 'cn';
    document.documentElement.dataset.ratesColor = mode;
    document.querySelectorAll('.rc-tab').forEach(function (b) {
      b.classList.toggle('active', b.dataset.rcmode === mode);
    });
  }

  function populateConverterSelect() {
    if (!Rates || !dom.convAssetSelect) return;
    var fiatOpts = Rates.ASSETS.filter(function (a) { return a.type === 'fiat'; })
      .map(function (a) { return '<option value="' + a.code + '">' + a.code + ' · ' + a.name + '</option>'; }).join('');
    var cryptoOpts = Rates.ASSETS.filter(function (a) { return a.type === 'crypto'; })
      .map(function (a) { return '<option value="' + a.code + '">' + a.code + ' · ' + a.name + '</option>'; }).join('');
    dom.convAssetSelect.innerHTML =
      '<optgroup label="法定货币 (Fiat)">' + fiatOpts + '</optgroup>' +
      '<optgroup label="虚拟币 (Crypto)">' + cryptoOpts + '</optgroup>';
    dom.convAssetSelect.value = convAssetCode;
  }

  function updateConverter(sourceSide) {
    if (!Rates || !dom.convForeignInput || !dom.convCnyInput) return;
    var asset = Rates.getAsset(convAssetCode);
    var snap = Rates.getSnapshot();
    var info = snap.rates[asset.code] || { cny: asset.defaultRate, usd: asset.defaultUsd || 1, change24h: null };
    var ratePerUnit = info.cny || asset.defaultRate;

    var unitPrefix = asset.unit > 1 ? (asset.unit + ' ' + asset.code) : ('1 ' + asset.code);
    dom.convUnitHint.textContent = unitPrefix + ' = ¥' + Rates.formatCnyPrice(asset, ratePerUnit);
    if (asset.type === 'crypto' && info.usd > 0) {
      dom.convUsdHint.textContent = '≈ $' + info.usd.toLocaleString('en-US', { maximumFractionDigits: info.usd >= 100 ? 0 : 4 }) + ' USD';
    } else {
      dom.convUsdHint.textContent = '1 CNY ≈ ' + (1 / ratePerUnit).toFixed(ratePerUnit < 0.1 ? 2 : 4) + ' ' + asset.code;
    }

    if (sourceSide === 'cny') {
      var cnyAmt = Number(dom.convCnyInput.value);
      if (!isNaN(cnyAmt) && ratePerUnit > 0) {
        var res = cnyAmt / ratePerUnit;
        dom.convForeignInput.value = res >= 100 ? res.toFixed(2) : (res >= 1 ? res.toFixed(4) : res.toFixed(6));
      }
    } else {
      var fAmt = Number(dom.convForeignInput.value);
      if (!isNaN(fAmt)) {
        var cnyRes = fAmt * ratePerUnit;
        dom.convCnyInput.value = cnyRes >= 100 ? cnyRes.toFixed(2) : cnyRes.toFixed(4);
      }
    }
  }

  function formatChangeBadge(chg) {
    if (typeof chg !== 'number' || isNaN(chg) || Math.abs(chg) < 0.005) return '';
    var cls = chg >= 0 ? 'up' : 'down';
    var sign = chg >= 0 ? '+' : '';
    return '<span class="rt-chg mono ' + cls + '">' + sign + chg.toFixed(2) + '%</span>';
  }

  function renderCoverRatesStrip() {
    if (!Rates || !dom.coverRatesStrip) return;
    var snap = Rates.getSnapshot();
    if (dom.coverRatesDot) dom.coverRatesDot.classList.toggle('live', Boolean(snap.live));

    var pinned = Array.isArray(store.settings.ratesPinned) && store.settings.ratesPinned.length
      ? store.settings.ratesPinned
      : Rates.DEFAULT_PINNED;

    dom.coverRatesStrip.innerHTML = '';
    pinned.forEach(function (code) {
      var asset = Rates.getAsset(code);
      if (!asset) return;
      var info = snap.rates[code] || { cny: asset.defaultRate, change24h: null };
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'rate-ticker-chip ' + asset.type;
      var codeLabel = asset.unit > 1 ? (asset.unit + ' ' + asset.code) : asset.code;
      chip.title = asset.name + ' (' + codeLabel + ') 兑人民币，点击进入双向换算';
      chip.innerHTML =
        '<span class="rt-code mono">' + Markdown.escapeHtml(codeLabel) + '</span>' +
        '<span class="rt-price mono">¥' + Markdown.escapeHtml(Rates.formatCnyPrice(asset, info.cny)) + '</span>' +
        formatChangeBadge(info.change24h);
      chip.addEventListener('click', function () {
        convAssetCode = asset.code;
        if (dom.convAssetSelect) dom.convAssetSelect.value = asset.code;
        dom.convForeignInput.value = String(asset.unit > 1 ? asset.unit : (asset.code === 'BTC' ? 1 : 100));
        switchView('rates');
      });
      dom.coverRatesStrip.appendChild(chip);
    });
  }

  function renderRatesView() {
    if (!Rates || !dom.ratesCardGrid) return;
    applyRatesColorMode();
    var snap = Rates.getSnapshot();

    if (snap.live && snap.updatedAt) {
      var dt = new Date(snap.updatedAt);
      var tStr = Storage.pad2(dt.getHours()) + ':' + Storage.pad2(dt.getMinutes()) + ':' + Storage.pad2(dt.getSeconds());
      dom.ratesStatusBadge.textContent = '实时行情 · ' + tStr + ' · 30s自动更新';
      dom.ratesStatusBadge.classList.add('live');
    } else if (snap.updatedAt) {
      dom.ratesStatusBadge.textContent = '最近缓存 · 点击刷新获取最新';
      dom.ratesStatusBadge.classList.remove('live');
    } else {
      dom.ratesStatusBadge.textContent = '参考汇率 · 正在同步实时源';
      dom.ratesStatusBadge.classList.remove('live');
    }

    if (dom.convAssetSelect) dom.convAssetSelect.value = convAssetCode;
    updateConverter(convDirection === 'fromCny' ? 'cny' : 'foreign');

    document.querySelectorAll('.rf-pill').forEach(function (b) {
      b.classList.toggle('active', b.dataset.rf === ratesFilter);
    });

    var pinnedSet = {};
    (store.settings.ratesPinned || Rates.DEFAULT_PINNED).forEach(function (c) { pinnedSet[c] = true; });
    var kw = ratesSearch.trim().toLowerCase();

    var list = Rates.ASSETS.filter(function (a) {
      if (ratesFilter === 'fiat' && a.type !== 'fiat') return false;
      if (ratesFilter === 'crypto' && a.type !== 'crypto') return false;
      if (ratesFilter === 'pinned' && !pinnedSet[a.code]) return false;
      if (kw && (a.code + ' ' + a.name + ' ' + a.en).toLowerCase().indexOf(kw) === -1) return false;
      return true;
    });

    dom.ratesCardGrid.innerHTML = '';
    if (!list.length) {
      dom.ratesCardGrid.innerHTML = '<div class="todo-empty" style="grid-column:1/-1"><span class="mono">NO CURRENCY</span>未找到匹配的币种</div>';
      return;
    }

    list.forEach(function (asset) {
      var info = snap.rates[asset.code] || { cny: asset.defaultRate, usd: asset.defaultUsd || 0, change24h: null };
      var isPinned = Boolean(pinnedSet[asset.code]);
      var isSel = asset.code === convAssetCode;
      var unitLabel = asset.unit > 1 ? (asset.unit + ' ' + asset.code + ' 兑人民币') : ('1 ' + asset.code + ' 兑人民币');

      var card = document.createElement('article');
      card.className = 'rate-card ' + asset.type + (isSel ? ' selected' : '');
      card.innerHTML =
        '<div class="rc-top">' +
          '<div class="rc-id">' +
            '<span class="rc-badge">' + Markdown.escapeHtml(asset.badge) + '</span>' +
            '<div><div class="rc-name">' + Markdown.escapeHtml(asset.name) + '</div><div class="rc-sub mono">' + Markdown.escapeHtml(asset.code) + '</div></div>' +
          '</div>' +
          '<button type="button" class="rc-star' + (isPinned ? ' pinned' : '') + '" title="' + (isPinned ? '已置顶大封面（点击取消）' : '置顶到大封面行情条') + '">' + (isPinned ? '★' : '☆') + '</button>' +
        '</div>' +
        '<div class="rc-price-row">' +
          '<span class="rc-price mono">¥' + Markdown.escapeHtml(Rates.formatCnyPrice(asset, info.cny)) + '</span>' +
          (asset.type === 'fiat'
            ? '<span class="rt-chg fx">实时牌价</span>'
            : formatChangeBadge(info.change24h)) +
        '</div>' +
        '<div class="rc-foot">' +
          '<span class="rc-unit mono">' + Markdown.escapeHtml(unitLabel) + '</span>' +
          (asset.type === 'crypto' && info.usd > 0
            ? '<span class="mono">$' + info.usd.toLocaleString('en-US', { maximumFractionDigits: info.usd >= 100 ? 0 : 4 }) + '</span>'
            : '<span class="mono">1 CNY ≈ ' + (1 / info.cny).toFixed(info.cny < 0.1 ? 1 : 3) + '</span>') +
        '</div>';

      card.querySelector('.rc-star').addEventListener('click', function (e) {
        e.stopPropagation();
        var arr = (store.settings.ratesPinned || Rates.DEFAULT_PINNED).slice();
        var idx = arr.indexOf(asset.code);
        if (idx >= 0) {
          if (arr.length <= 1) { showToast('大封面行情条至少保留 1 个币种', 'warn'); return; }
          arr.splice(idx, 1);
        } else {
          arr.push(asset.code);
        }
        store.settings.ratesPinned = arr;
        persist();
        renderRatesView();
        renderCoverRatesStrip();
        showToast(idx >= 0 ? ('已取消置顶 ' + asset.name) : ('已置顶 ' + asset.name + ' 到大封面行情条'), 'success');
      });

      card.addEventListener('click', function () {
        convAssetCode = asset.code;
        dom.convAssetSelect.value = asset.code;
        dom.convForeignInput.value = String(asset.unit > 1 ? asset.unit : (asset.code === 'BTC' ? 1 : 100));
        convDirection = 'toCny';
        renderRatesView();
      });

      dom.ratesCardGrid.appendChild(card);
    });
  }

  function triggerRatesRefresh(manual) {
    if (!Rates) return;
    if (manual && dom.btnRatesRefresh) dom.btnRatesRefresh.disabled = true;
    Rates.refresh().then(function () {
      renderCoverRatesStrip();
      if (activeView === 'rates') renderRatesView();
      if (manual) showToast('实时汇率与虚拟币行情已更新', 'success');
    }).catch(function () {
      if (manual) showToast('当前离线或行情源波动，继续展示最近缓存汇率', 'warn');
    }).finally(function () {
      if (manual && dom.btnRatesRefresh) dom.btnRatesRefresh.disabled = false;
    });
  }

  function initRatesModule() {
    if (!Rates) return;
    applyRatesColorMode();
    populateConverterSelect();
    renderCoverRatesStrip();
    triggerRatesRefresh(false);

    if (ratesPollTimer) clearInterval(ratesPollTimer);
    ratesPollTimer = setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      if (activeView === 'cover' || activeView === 'rates') {
        triggerRatesRefresh(false);
      }
    }, 30000);
  }

  /* ========================================================================
     Daily Weather Pill + Rich Hover/Pin Forecast Card (24h Curve & 7-Day)
     ======================================================================== */

  function weatherCityKey(c) {
    if (!c || typeof c !== 'object') return 'auto';
    return (c.name || '') + '@' + Number(c.lat || 0).toFixed(2) + ',' + Number(c.lon || 0).toFixed(2);
  }

  function bindHourlyChartHover(container, readoutEl, defaultReadout, detailed) {
    if (!container || !readoutEl) return;
    var hoverDot = container.querySelector('.wx-hover-dot');
    container.querySelectorAll('.wx-hit').forEach(function (rect) {
      rect.addEventListener('mouseenter', function () {
        var rProb = Number(rect.dataset.wxRain) || 0;
        var dayTag = rect.dataset.wxDay ? (rect.dataset.wxDay + ' ') : '';
        var extra = detailed
          ? (' · 风 ' + (rect.dataset.wxWind || 0) + 'km/h · UV ' + (rect.dataset.wxUv || 0))
          : '';
        readoutEl.textContent =
          rect.dataset.wxIcon + ' ' + dayTag + rect.dataset.wxTime + ' · ' + rect.dataset.wxTemp + '°C · ' + rect.dataset.wxLabel +
          (rProb >= 10 ? (' · 降水 ' + rProb + '%') : '') + extra;
        if (hoverDot) {
          hoverDot.setAttribute('cx', rect.dataset.wxCx);
          hoverDot.setAttribute('cy', rect.dataset.wxCy);
          hoverDot.classList.remove('hidden');
        }
      });
    });
    var svgEl = container.querySelector('.wx-chart-svg');
    if (svgEl) {
      svgEl.addEventListener('mouseleave', function () {
        readoutEl.textContent = readoutEl.dataset.defaultText || defaultReadout;
        if (hoverDot) hoverDot.classList.add('hidden');
      });
    }
  }

  function format24hSpanLabel(hourly) {
    if (!Array.isArray(hourly) || hourly.length < 2) return '未来 24 小时';
    var startT = hourly[0].time || '00:00';
    var endItem = hourly[hourly.length - 1];
    var endT = endItem.time || startT;
    return startT + ' → 明日 ' + endT;
  }

  function getRolling24hMinMax(hourly, fallbackToday) {
    if (Array.isArray(hourly) && hourly.length >= 2) {
      var temps = hourly.map(function (h) { return Number(h.temp); }).filter(function (n) { return !isNaN(n); });
      if (temps.length) {
        return { low: Math.min.apply(null, temps), high: Math.max.apply(null, temps) };
      }
    }
    return {
      low: fallbackToday ? Number(fallbackToday.low) : 0,
      high: fallbackToday ? Number(fallbackToday.high) : 0
    };
  }

  function renderDailyListInto(listEl, daily) {
    if (!listEl) return;
    var gMin = Infinity, gMax = -Infinity;
    daily.forEach(function (d) {
      if (d.low < gMin) gMin = d.low;
      if (d.high > gMax) gMax = d.high;
    });
    var gSpan = Math.max(1, gMax - gMin);
    listEl.innerHTML = '';
    daily.forEach(function (d, idx) {
      var lbl = Weather.parseDateLabel(d.date, idx);
      var wd = Weather.decodeWmo(d.code, 1);
      var leftPct = ((d.low - gMin) / gSpan) * 100;
      var widthPct = Math.max(10, ((d.high - d.low) / gSpan) * 100);
      if (leftPct + widthPct > 100) leftPct = Math.max(0, 100 - widthPct);

      var li = document.createElement('li');
      li.className = 'wx-day-row' + (idx === 0 ? ' today' : '') + (idx === daily.length - 1 && idx >= 7 ? ' week-end' : '');
      li.innerHTML =
        '<div class="wx-d-date"><strong>' + Markdown.escapeHtml(lbl.primary) + '</strong><span>' + Markdown.escapeHtml(lbl.sub) + '</span></div>' +
        '<span class="wx-d-ico" aria-hidden="true">' + wd.icon + '</span>' +
        '<div class="wx-d-desc"><span>' + Markdown.escapeHtml(wd.label) + '</span>' +
          (d.precipProb >= 20 ? '<span class="wx-d-rain mono">💧' + Math.round(d.precipProb) + '%</span>' : '') +
        '</div>' +
        '<span class="wx-d-lo mono">' + Math.round(d.low) + '°</span>' +
        '<div class="wx-d-bar-track"><div class="wx-d-bar-fill" style="left:' + leftPct.toFixed(1) + '%;width:' + widthPct.toFixed(1) + '%"></div></div>' +
        '<span class="wx-d-hi mono">' + Math.round(d.high) + '°</span>';
      listEl.appendChild(li);
    });
    return { gMin: gMin, gMax: gMax };
  }

  function renderWeatherWidget() {
    if (!Weather || !dom.btnCoverWeather) return;
    var snap = Weather.getSnapshot();
    var data = snap.data;
    if (!data || !data.current) return;

    var cur = data.current;
    var today = data.today || (data.daily && data.daily[0]) || { high: cur.temp, low: cur.temp, code: cur.code };
    var loc = data.location || { name: '上海', auto: true };
    var wCur = Weather.decodeWmo(cur.code, cur.isDay);

    var tempRound = Math.round(cur.temp);
    var range24 = getRolling24hMinMax(data.hourly, today);
    var loRound = Math.round(range24.low);
    var hiRound = Math.round(range24.high);

    // 1. Cover Hero Compact Pill (Real-Time + Next 24h Low~High)
    dom.wxPillIcon.textContent = wCur.icon;
    dom.wxPillCity.textContent = loc.name || '当前城市';
    dom.wxPillTemp.textContent = tempRound + '°';
    dom.wxPillDesc.textContent = wCur.label;
    dom.wxPillRange.textContent = loRound + '°~' + hiRound + '°';

    function formatLocTag(locObj, snapObj) {
      if (store.settings.weatherCity) {
        return (locObj && locObj.admin && locObj.admin !== locObj.name) ? locObj.admin : '已选城市';
      }
      if (snapObj && snapObj.locStatus === 'denied') return '未授权定位';
      if (snapObj && snapObj.locStatus === 'disabled') return '定位未开启';
      if (snapObj && snapObj.locStatus === 'locating') return '定位中...';
      return (locObj && locObj.admin && locObj.admin !== locObj.name) ? ('手机定位 · ' + locObj.admin) : '手机定位';
    }

    // 2. Popover Header & Metrics
    dom.wxPopIcon.textContent = wCur.icon;
    dom.wxPopCity.textContent = loc.name || '当前位置';
    dom.wxPopLocTag.textContent = formatLocTag(loc, snap);
    if (data.live && data.updatedAt) {
      var dt = new Date(data.updatedAt);
      dom.wxPopUpdated.textContent = '更新于 ' + Storage.pad2(dt.getHours()) + ':' + Storage.pad2(dt.getMinutes());
    } else if (data.updatedAt) {
      dom.wxPopUpdated.textContent = '最近缓存';
    } else {
      dom.wxPopUpdated.textContent = snap.locMessage || '等待定位';
    }

    dom.wxPopTemp.textContent = tempRound + '°';
    dom.wxPopDesc.textContent = wCur.label;
    dom.wxPopHilo.textContent = '24h 低 ' + loRound + '° · 高 ' + hiRound + '°';
    dom.wxMetricFeels.textContent = Math.round(cur.feelsLike) + '°';
    dom.wxMetricHum.textContent = (cur.humidity || 0) + '%';
    var windInfo = Weather.describeWind(cur.windSpeed, cur.windDir);
    dom.wxMetricWind.textContent = windInfo.dirName + ' ' + windInfo.speedKmh + ' km/h';

    // 3. Rolling Next 24-Hour Smooth SVG Temperature Curve (Now -> Tomorrow same hour)
    var hourlyArr = data.hourly || [];
    var nowHour = hourlyArr[0] ? hourlyArr[0].hour : new Date().getHours();
    var spanLabel = format24hSpanLabel(hourlyArr);
    if (dom.wxPop24hTitle) dom.wxPop24hTitle.textContent = '未来 24 小时趋势 (' + spanLabel + ')';

    var curHourObj = hourlyArr[0];
    var defaultReadout = curHourObj
      ? ('现在 ' + curHourObj.time + ' · ' + Math.round(curHourObj.temp) + '°C · ' + wCur.label + (curHourObj.precipProb >= 15 ? (' · 降水 ' + Math.round(curHourObj.precipProb) + '%') : ''))
      : ('现在 ' + tempRound + '°C · ' + wCur.label);
    dom.wxHourReadout.textContent = defaultReadout;
    dom.wxHourReadout.dataset.defaultText = defaultReadout;
    dom.wxHourlyChart.innerHTML = Weather.buildHourlyChartSvg(hourlyArr, nowHour, 'pop');
    bindHourlyChartHover(dom.wxHourlyChart, dom.wxHourReadout, defaultReadout, false);

    // 4. Weekly Summary & 7-Day Forecast List
    var daily = Array.isArray(data.daily) ? data.daily.slice(0, 8) : [];
    dom.wxWeekSummary.textContent = Weather.generateWeekSummary(daily);
    var range = renderDailyListInto(dom.wxDailyList, daily);
    if (dom.wxWeekRangeBadge && range && Number.isFinite(range.gMin)) {
      dom.wxWeekRangeBadge.textContent = '未来一周 ' + Math.round(range.gMin) + '°~' + Math.round(range.gMax) + '°C';
    }

    if (activeView === 'weather') renderWeatherPage();
  }

  function renderWeatherPage() {
    if (!Weather || !dom.wxPageCity) return;
    var snap = Weather.getSnapshot();
    var data = snap.data;
    if (!data || !data.current) return;

    var cur = data.current;
    var today = data.today || (data.daily && data.daily[0]) || { high: cur.temp, low: cur.temp, code: cur.code };
    var loc = data.location || { name: '当前位置', auto: true };
    var wCur = Weather.decodeWmo(cur.code, cur.isDay);

    // Hero Summary
    dom.wxPageIcon.textContent = wCur.icon;
    dom.wxPageCity.textContent = loc.name || '当前位置';
    if (store.settings.weatherCity) {
      dom.wxPageLocTag.textContent = (loc.admin && loc.admin !== loc.name) ? loc.admin : '已选城市';
    } else if (snap.locStatus === 'denied') {
      dom.wxPageLocTag.textContent = '未授权定位';
    } else if (snap.locStatus === 'disabled') {
      dom.wxPageLocTag.textContent = '定位未开启';
    } else if (snap.locStatus === 'locating') {
      dom.wxPageLocTag.textContent = '手机定位中...';
    } else {
      dom.wxPageLocTag.textContent = (loc.admin && loc.admin !== loc.name) ? ('手机定位 · ' + loc.admin) : '手机定位';
    }
    if (data.live && data.updatedAt) {
      var dt = new Date(data.updatedAt);
      dom.wxPageUpdated.textContent = '更新于 ' + Storage.pad2(dt.getHours()) + ':' + Storage.pad2(dt.getMinutes());
    } else {
      dom.wxPageUpdated.textContent = data.updatedAt ? '最近缓存' : (snap.locMessage || '等待定位');
    }
    var range24 = getRolling24hMinMax(data.hourly, today);
    dom.wxPageTemp.textContent = Math.round(cur.temp) + '°';
    dom.wxPageDesc.textContent = wCur.label;
    dom.wxPageHilo.textContent = '未来24h 低 ' + Math.round(range24.low) + '° · 高 ' + Math.round(range24.high) + '°';
    dom.wxPageFeels.textContent = Math.round(cur.feelsLike) + '°';
    dom.wxPageHum.textContent = (cur.humidity || 0) + '%';
    dom.wxPageRain.textContent = Math.round(today.precipProb || 0) + '%';

    // Province bar & City Quick Pills (when search box empty)
    renderWeatherProvinceBar(dom.wxPageProvBar, dom.wxPageCityResults, dom.wxPageCityInput);
    if (dom.wxPageCityInput && !dom.wxPageCityInput.value.trim()) {
      renderWeatherActiveProvinceList(dom.wxPageProvBar, dom.wxPageCityResults);
    }

    // Rolling Next 24h Curve (Now -> Tomorrow same hour)
    var hourlyArr = data.hourly || [];
    var nowHour = hourlyArr[0] ? hourlyArr[0].hour : new Date().getHours();
    var spanLabel = format24hSpanLabel(hourlyArr);
    if (dom.wxPage24hTitle) dom.wxPage24hTitle.textContent = '未来 24 小时逐时趋势 (' + spanLabel + ')';
    var curHourObj = hourlyArr[0];
    var defaultReadout = curHourObj
      ? ('现在 ' + curHourObj.time + ' · ' + Math.round(curHourObj.temp) + '°C · ' + wCur.label + ' · 风 ' + (curHourObj.windSpeed || cur.windSpeed || 0) + 'km/h · UV ' + (curHourObj.uv || 0))
      : ('现在 ' + Math.round(cur.temp) + '°C · ' + wCur.label);
    dom.wxPageHourReadout.textContent = defaultReadout;
    dom.wxPageHourReadout.dataset.defaultText = defaultReadout;
    dom.wxPageHourlyChart.innerHTML = Weather.buildHourlyChartSvg(hourlyArr, nowHour, 'page');
    bindHourlyChartHover(dom.wxPageHourlyChart, dom.wxPageHourReadout, defaultReadout, true);

    // 7-Day Forecast & Weekly Summary
    var daily = Array.isArray(data.daily) ? data.daily.slice(0, 8) : [];
    dom.wxPageWeekSummary.textContent = Weather.generateWeekSummary(daily);
    var range = renderDailyListInto(dom.wxPageDailyList, daily);
    if (dom.wxPageWeekBadge && range && Number.isFinite(range.gMin)) {
      dom.wxPageWeekBadge.textContent = '未来一周 ' + Math.round(range.gMin) + '°~' + Math.round(range.gMax) + '°C';
    }

    // Quad Card 1: Wind Compass & Beaufort
    var wind = Weather.describeWind(cur.windSpeed, cur.windDir);
    dom.wxDWindLevel.textContent = wind.levelLabel;
    dom.wxDWindDir.textContent = wind.dirName;
    dom.wxDWindSpeed.textContent = wind.speedKmh + ' km/h · ' + wind.deg + '°';
    dom.wxDWindMax.textContent = '今日最大阵风 ' + Math.round(today.windMax || wind.speedKmh) + ' km/h';
    if (dom.wxCompassNeedle) {
      dom.wxCompassNeedle.setAttribute('transform', 'rotate(' + wind.deg + ' 44 44)');
    }

    // Quad Card 2: Air Quality AQI
    var aq = Weather.describeAqi(data.airQuality);
    var aqiColorMap = { good: 'green', mod: 'blue', warn: 'yellow', poor: 'red', bad: 'purple', muted: '' };
    dom.wxDAqiVal.textContent = String(aq.aqi);
    dom.wxDAqiBadge.textContent = aq.label;
    dom.wxDAqiBadge.className = 'wx-dcard-badge ' + (aqiColorMap[aq.badge] || '');
    dom.wxDAqiBar.style.width = Math.max(4, aq.pct) + '%';
    dom.wxDPm25.textContent = aq.pm25;
    dom.wxDPm10.textContent = aq.pm10;
    dom.wxDO3.textContent = aq.o3;
    dom.wxDNo2.textContent = aq.no2;
    dom.wxDAqiAdvice.textContent = aq.advice;

    // Quad Card 3: UV, Pressure & Cloud Cover
    var uvNow = Weather.describeUv(cur.uvIndex !== undefined ? cur.uvIndex : (today.uvMax || 0));
    var uvPeak = Weather.describeUv(today.uvMax || cur.uvIndex || 0);
    var uvColorMap = { good: 'green', mod: 'yellow', warn: 'red', poor: 'red', bad: 'purple' };
    dom.wxDUvVal.textContent = String(uvNow.value);
    dom.wxDUvBadge.textContent = uvNow.label;
    dom.wxDUvBadge.className = 'wx-dcard-badge ' + (uvColorMap[uvNow.badge] || 'yellow');
    dom.wxDUvPeak.textContent = '今日峰值 UV ' + uvPeak.value + ' (' + uvPeak.label + ')';
    dom.wxDUvBar.style.width = Math.max(5, uvPeak.pct) + '%';
    dom.wxDPressure.textContent = (cur.pressure || 1013) + ' hPa';
    dom.wxDCloud.textContent = (cur.cloudCover !== undefined ? cur.cloudCover : 0) + '%';
    dom.wxDUvAdvice.textContent = uvPeak.advice;

    // Quad Card 4: Sunrise & Sunset Sun Arc
    var sunInfo = Weather.buildSunArcSvg(today.sunrise || '06:30', today.sunset || '17:30', cur.time);
    dom.wxSunArcWrap.innerHTML = sunInfo.svg;
    dom.wxSunDuration.textContent = sunInfo.durationText;
    dom.wxSunBadge.textContent = (today.sunrise || '06:30') + ' - ' + (today.sunset || '17:30');

    // Life Advice 6 Tiles
    var advices = Weather.generateLifeAdvice(data);
    dom.wxAdviceGrid.innerHTML = '';
    advices.forEach(function (item) {
      var div = document.createElement('div');
      div.className = 'wx-advice-card';
      div.innerHTML =
        '<div class="wx-adv-head">' +
          '<span class="wx-adv-title"><span aria-hidden="true">' + item.icon + '</span>' + Markdown.escapeHtml(item.title) + '</span>' +
          '<span class="wx-dcard-badge ' + Markdown.escapeHtml(item.color) + '">' + Markdown.escapeHtml(item.badge) + '</span>' +
        '</div>' +
        '<p class="wx-adv-text">' + Markdown.escapeHtml(item.text) + '</p>';
      dom.wxAdviceGrid.appendChild(div);
    });
  }

  function openWeatherPopover(pin) {
    if (!dom.weatherPopover) return;
    if (weatherHoverTimer) { clearTimeout(weatherHoverTimer); weatherHoverTimer = null; }
    weatherOpen = true;
    if (pin) weatherPinned = true;
    dom.weatherPopover.classList.remove('hidden');
    dom.btnCoverWeather.classList.add('open');
    dom.btnCoverWeather.classList.toggle('pinned', weatherPinned);
    dom.btnCoverWeather.setAttribute('aria-expanded', 'true');
    if (dom.weatherBackdrop && window.innerWidth <= 860) {
      dom.weatherBackdrop.classList.remove('hidden');
    }
    if (dom.wxPinState) {
      dom.wxPinState.textContent = weatherPinned ? '正在选城 · 点空白处或 Esc 关闭' : '点击卡片或胶囊直达天气详情页 →';
    }
  }

  function closeWeatherPopover() {
    if (!dom.weatherPopover) return;
    if (weatherHoverTimer) { clearTimeout(weatherHoverTimer); weatherHoverTimer = null; }
    weatherOpen = false;
    weatherPinned = false;
    dom.weatherPopover.classList.add('hidden');
    dom.btnCoverWeather.classList.remove('open', 'pinned');
    dom.btnCoverWeather.setAttribute('aria-expanded', 'false');
    if (dom.weatherBackdrop) dom.weatherBackdrop.classList.add('hidden');
    if (dom.wxCityPanel) dom.wxCityPanel.classList.add('hidden');
  }

  function scheduleCloseWeather() {
    if (weatherPinned || window.innerWidth <= 860) return;
    if (weatherHoverTimer) clearTimeout(weatherHoverTimer);
    weatherHoverTimer = setTimeout(function () {
      if (!weatherPinned) closeWeatherPopover();
    }, 220);
  }

  function renderWeatherCityOptionsInto(container, list) {
    if (!container) return;
    container.innerHTML = '';
    if (!list || !list.length) {
      container.innerHTML = '<span style="font-size:11.5px;color:var(--text-muted)">未找到匹配城市，可尝试中文全称或英文名</span>';
      return;
    }
    list.forEach(function (city) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wx-city-opt';
      var meta = [city.admin, city.country].filter(function (s) { return s && s !== city.name; }).slice(0, 2).join(' · ');
      btn.innerHTML = '<span>' + Markdown.escapeHtml(city.name) + '</span>' + (meta ? '<small>' + Markdown.escapeHtml(meta) + '</small>' : '');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        store.settings.weatherCity = {
          name: city.name,
          admin: city.admin || '',
          country: city.country || '',
          lat: Number(city.lat),
          lon: Number(city.lon)
        };
        lastWeatherCityKey = weatherCityKey(store.settings.weatherCity);
        persist();
        if (dom.wxCityPanel) dom.wxCityPanel.classList.add('hidden');
        if (dom.wxCityInput) dom.wxCityInput.value = '';
        if (dom.wxPageCityInput) dom.wxPageCityInput.value = '';
        triggerWeatherRefresh(true);
      });
      container.appendChild(btn);
    });
  }

  function shortProvinceLabel(prov) {
    return String(prov || '')
      .replace(/省|市|壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区/g, '');
  }

  function renderWeatherActiveProvinceList(barEl, resultsEl) {
    if (!resultsEl || !Weather) return;
    var activeProv = (barEl && barEl.dataset.activeProv) || '__hot__';
    if (activeProv === '__hot__') {
      renderWeatherCityOptionsInto(resultsEl, Weather.HOT_CITIES.slice(0, 12));
    } else {
      var list = Weather.getCitiesByProvince ? Weather.getCitiesByProvince(activeProv) : [];
      renderWeatherCityOptionsInto(resultsEl, list);
    }
  }

  function renderWeatherProvinceBar(barEl, resultsEl, inputEl) {
    if (!barEl || !Weather || typeof Weather.getProvinces !== 'function') return;
    if (barEl.dataset.built === '1') return;
    var provs = Weather.getProvinces();
    if (!provs || !provs.length) return;
    barEl.dataset.built = '1';
    barEl.dataset.activeProv = '__hot__';
    barEl.innerHTML = '';

    var items = [{ key: '__hot__', label: '热门' }].concat(provs.map(function (p) {
      return { key: p, label: shortProvinceLabel(p) };
    }));

    items.forEach(function (it) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wx-prov-chip' + (it.key === '__hot__' ? ' active' : '');
      btn.dataset.prov = it.key;
      btn.textContent = it.label;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        barEl.dataset.activeProv = it.key;
        barEl.querySelectorAll('.wx-prov-chip').forEach(function (el) {
          el.classList.toggle('active', el.dataset.prov === it.key);
        });
        if (inputEl && inputEl.value) inputEl.value = '';
        renderWeatherActiveProvinceList(barEl, resultsEl);
      });
      barEl.appendChild(btn);
    });
  }

  function renderWeatherCityOptions(list) {
    renderWeatherCityOptionsInto(dom.wxCityResults, list);
  }

  function toggleWeatherCitySearch(forceOpen) {
    if (!dom.wxCityPanel) return;
    var show = typeof forceOpen === 'boolean' ? forceOpen : dom.wxCityPanel.classList.contains('hidden');
    if (show) {
      openWeatherPopover(true); // auto-pin when user searches cities
      dom.wxCityPanel.classList.remove('hidden');
      renderWeatherProvinceBar(dom.wxProvBar, dom.wxCityResults, dom.wxCityInput);
      renderWeatherActiveProvinceList(dom.wxProvBar, dom.wxCityResults);
      setTimeout(function () { if (dom.wxCityInput) dom.wxCityInput.focus(); }, 30);
    } else {
      dom.wxCityPanel.classList.add('hidden');
    }
  }

  function triggerWeatherRefresh(manual, opts) {
    if (!Weather) return;
    if (manual && dom.btnWxRefresh) dom.btnWxRefresh.disabled = true;
    lastWeatherCityKey = weatherCityKey(store.settings.weatherCity);
    Weather.refresh(store.settings.weatherCity, opts || {}).then(function (d) {
      renderWeatherWidget();
      if (manual) {
        var locName = (d.location && d.location.name) || '';
        var locAdmin = (d.location && d.location.admin && d.location.admin !== locName) ? ('（' + d.location.admin + '）') : '';
        var prefix = store.settings.weatherCity ? '已更新 ' : '已手机定位到 ';
        showToast(prefix + locName + locAdmin + ' 实时天气与 7 日预报', 'success');
      }
    }).catch(function (err) {
      renderWeatherWidget();
      if (manual) {
        var msg = (err && err.message) ? err.message : '无法获取手机定位或天气，请检查定位权限或手动选择城市';
        showToast(msg, 'warn');
      }
    }).finally(function () {
      if (manual && dom.btnWxRefresh) dom.btnWxRefresh.disabled = false;
    });
  }

  function initWeatherModule() {
    if (!Weather) return;
    renderWeatherWidget();
    triggerWeatherRefresh(false);

    if (weatherPollTimer) clearInterval(weatherPollTimer);
    weatherPollTimer = setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      triggerWeatherRefresh(false);
    }, 30 * 60 * 1000);
  }

  /* ========================================================================
     Daily & Monthly Income Live 2-Second Ticker + Custom Entry & Stream Modals
     ======================================================================== */

  function formatMoney(val) {
    var n = Number(val) || 0;
    return '¥' + n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatCountdownHMS(totalSec) {
    var s = Math.max(0, Math.floor(Number(totalSec) || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var rem = s % 60;
    return Storage.pad2(h) + ':' + Storage.pad2(m) + ':' + Storage.pad2(rem);
  }

  var WORK_BELL_LOG_KEY = 'aether_work_bell_v1';
  function getWorkBellLog() {
    try { return JSON.parse(localStorage.getItem(WORK_BELL_LOG_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function markWorkBellFired(key) {
    try {
      var log = getWorkBellLog();
      log[key] = Date.now();
      // Keep only recent 20 keys
      var keys = Object.keys(log);
      if (keys.length > 20) {
        keys.sort(function (a, b) { return log[b] - log[a]; });
        var trimmed = {};
        keys.slice(0, 20).forEach(function (k) { trimmed[k] = log[k]; });
        log = trimmed;
      }
      localStorage.setItem(WORK_BELL_LOG_KEY, JSON.stringify(log));
    } catch (e) {}
  }

  function showWorkBellPopup(kind, streamInfo, sum) {
    if (!dom.workBellDialog) return;
    var s = streamInfo || (sum && sum.primaryStream) || {
      name: '固定工资', startTime: '09:00', endTime: '17:00', dailyRate: 200, workHours: 8, perMinute: 0.42, per2Sec: 0.0139
    };
    var isEnd = kind === 'end';
    dom.workBellBanner.classList.toggle('clock-out', isEnd);
    dom.workBellIco.textContent = isEnd ? '🎉' : '☀️';
    dom.workBellTag.textContent = isEnd ? 'CLOCK OUT · 下班打卡提醒' : 'CLOCK IN · 上班开工提醒';
    dom.workBellTime.textContent = isEnd ? (s.endTime || '17:00') : (s.startTime || '09:00');
    dom.workBellTitle.textContent = isEnd
      ? ('下班时间到了！辛苦啦 🎉')
      : ('上班时间到了！元气开工 ☀️');
    dom.workBellDesc.textContent = isEnd
      ? ('「' + s.name + '」今日 ' + s.workHours + ' 小时工作圆满结束，固定日薪 ' + formatMoney(s.dailyRate) + ' 已 100% 落袋，快准时下班好好休息吧！')
      : ('「' + s.name + '」已开始按上班时段（' + s.startTime + '–' + s.endTime + '，共 ' + s.workHours + 'h）每 2 秒实时计薪，祝你今天高效顺利！');
    dom.workBellStats.textContent = isEnd
      ? ('💰 今日累计总收入：' + formatMoney(sum.todayTotal) + '  |  本月累计：' + formatMoney(sum.monthTotal))
      : ('⚡ 预计日薪 ' + formatMoney(s.dailyRate) + ' · 每分钟 ¥' + (s.perMinute || 0).toFixed(2) + ' · 每 2 秒 +¥' + (s.per2Sec || 0).toFixed(4));
    dom.btnWorkBellOk.textContent = isEnd ? '🎉 开心下班' : '🚀 开始今日计薪';

    if (store.settings.soundChime && AudioEngine) {
      AudioEngine.playChime(isEnd ? 'breakDone' : 'focusDone');
    }
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(dom.workBellTitle.textContent, { body: dom.workBellDesc.textContent, icon: 'assets/icon.svg' });
      } catch (e) {}
    }
    if (!dom.workBellDialog.open) dom.workBellDialog.showModal();
  }

  function checkWorkBellAlerts(sum) {
    if (!sum || !Array.isArray(sum.breakdown)) return;
    var log = getWorkBellLog();
    var nowSec = sum.nowSec;
    sum.breakdown.forEach(function (item) {
      if (item.type !== 'stream' || !item.activeToday || item.workBell === false) return;
      var startKey = sum.todayKey + '|start|' + item.id + '|' + item.startTime;
      var endKey = sum.todayKey + '|end|' + item.id + '|' + item.endTime;

      if (nowSec >= item.startSec && (nowSec - item.startSec) <= 120 && !log[startKey]) {
        markWorkBellFired(startKey);
        showWorkBellPopup('start', item, sum);
      } else if (nowSec >= item.endSec && (nowSec - item.endSec) <= 120 && !log[endKey]) {
        markWorkBellFired(endKey);
        showWorkBellPopup('end', item, sum);
      }
    });
  }

  function updateStreamRatePreview() {
    if (!dom.incStreamRatePreview) return;
    var amt = Math.max(0, Number(dom.incSAmount.value) || 0);
    var mode = dom.incSMode.value === 'daily' ? 'daily' : 'monthly';
    var days = Math.max(1, Math.min(31, Number(dom.incSDays.value) || 22));
    var dailyRate = mode === 'monthly' ? (amt / days) : amt;

    var parseSec = function (str, fb) {
      var p = String(str || '').split(':');
      return p.length >= 2 ? ((Number(p[0]) || 0) * 3600 + (Number(p[1]) || 0) * 60) : fb;
    };
    var st = parseSec(dom.incSStart.value, 9 * 3600);
    var en = parseSec(dom.incSEnd.value, 17 * 3600);
    if (en <= st) en = 24 * 3600;
    var durSec = Math.max(60, en - st);
    var hrs = Math.round((durSec / 3600) * 100) / 100;
    var perSec = dailyRate / durSec;
    var per2 = perSec * 2;
    var perMin = perSec * 60;

    dom.incStreamRatePreview.textContent =
      '日薪 ' + formatMoney(dailyRate) + ' · 上班 ' + hrs + 'h · 每分钟 ¥' + perMin.toFixed(2) + ' · 每秒 ¥' + perSec.toFixed(4) + ' · 每2秒 +¥' + per2.toFixed(4);
  }

  function renderCoverIncomeBar(advanceTicker) {
    if (!dom.coverIncToday || !Storage.computeIncomeSummary) return;
    var sum = Storage.computeIncomeSummary(store.income, new Date());

    dom.coverIncToday.textContent = formatMoney(sum.todayTotal);
    dom.coverIncMonth.textContent = formatMoney(sum.monthTotal);

    if (lastDisplayedTodayIncome >= 0 && sum.todayTotal > lastDisplayedTodayIncome + 0.004) {
      dom.coverIncToday.classList.add('tick-flash');
      setTimeout(function () { if (dom.coverIncToday) dom.coverIncToday.classList.remove('tick-flash'); }, 500);
    }
    lastDisplayedTodayIncome = sum.todayTotal;

    // Build 2-second rotating detail messages with exact per-2s rate & clock-in/clock-out countdown
    var slides = [];
    sum.breakdown.forEach(function (item) {
      if (item.type === 'stream') {
        if (item.status === 'working') {
          slides.push(
            item.icon + ' ' + item.name + ' 计薪中 · 每2秒 +¥' + item.per2Sec.toFixed(4) +
            ' (每分 ¥' + item.perMinute.toFixed(2) + ') · 距下班 ' + formatCountdownHMS(item.secToEnd)
          );
        } else if (item.status === 'before') {
          slides.push(
            '⏰ ' + item.name + ' · 距上班 ' + item.startTime + ' 还有 ' + formatCountdownHMS(item.secToStart) +
            '（日薪 ' + formatMoney(item.dailyRate) + ' / ' + item.workHours + 'h）'
          );
        } else if (item.status === 'done') {
          slides.push(
            '🎉 已下班 · ' + item.name + ' 今日 ' + formatMoney(item.dailyRate) + ' 已 100% 落袋（' + item.startTime + '–' + item.endTime + '）'
          );
        } else {
          slides.push(item.icon + ' ' + item.name + ' · 周末休息日（本月累计 ' + formatMoney(item.monthAmount) + '）');
        }
      } else {
        slides.push(item.icon + ' 今日新增 · ' + item.name + ' +' + formatMoney(item.todayAmount));
      }
    });
    if (sum.hasConfigured) {
      slides.push('📊 本月汇总 ' + formatMoney(sum.monthTotal) + '（固定 ' + formatMoney(sum.streamsMonth) + ' + 自定义 ' + formatMoney(sum.customMonth) + '）');
    }

    if (!slides.length) {
      dom.coverIncTickerText.textContent = '点击「+ 记收入」添加自定义金额，或点「⚙ 明细与汇总」设置月薪与上班时间开启每 2 秒计薪与下班弹窗';
    } else {
      if (advanceTicker) incomeTickerIdx = (incomeTickerIdx + 1) % slides.length;
      else incomeTickerIdx = incomeTickerIdx % slides.length;
      var nextMsg = slides[incomeTickerIdx];
      if (dom.coverIncTickerText.textContent !== nextMsg) {
        dom.coverIncTickerText.style.animation = 'none';
        void dom.coverIncTickerText.offsetWidth;
        dom.coverIncTickerText.textContent = nextMsg;
        dom.coverIncTickerText.style.animation = '';
      }
    }

    if (dom.incMgrDialog && dom.incMgrDialog.open) {
      dom.incMgrToday.textContent = formatMoney(sum.todayTotal);
      dom.incMgrTodaySub.textContent = '固定实时 ' + formatMoney(sum.streamsToday) + ' · 自定义 ' + formatMoney(sum.customToday);
      dom.incMgrMonthLbl.textContent = sum.monthKey;
      dom.incMgrMonth.textContent = formatMoney(sum.monthTotal);
      dom.incMgrMonthSub.textContent = '固定累计 ' + formatMoney(sum.streamsMonth) + ' · 自定义 ' + formatMoney(sum.customMonth);
    }

    return sum;
  }

  function openIncomeEntryModal(entry) {
    if (!dom.incEntryDialog) return;
    var isEdit = Boolean(entry);
    dom.incEntryTitle.textContent = isEdit ? '编辑自定义收入' : '添加自定义收入';
    dom.btnIncEntrySubmit.textContent = isEdit ? '保存修改' : '保存并计入日/月汇总';
    dom.incEId.value = isEdit ? (entry.id || '') : '';
    dom.incEAmount.value = isEdit ? String(entry.amount || '') : '';
    dom.incETitle.value = isEdit ? (entry.title || '') : '';
    dom.incEDate.value = isEdit ? (entry.date || Storage.todayKey()) : Storage.todayKey();
    dom.incECat.value = isEdit ? (entry.category || '副业') : '副业';
    dom.incENote.value = isEdit ? (entry.note || '') : '';
    incEntryIcon = isEdit ? (entry.icon || '💵') : '✨';
    dom.incEntryDialog.showModal();
    setTimeout(function () { dom.incEAmount.focus(); }, 30);
  }

  function openIncomeStreamForm(stream) {
    if (!dom.formIncStream) return;
    var isEdit = Boolean(stream);
    dom.formIncStream.classList.remove('hidden');
    dom.btnIncStreamSubmit.textContent = isEdit ? '保存修改' : '保存固定收入项';
    dom.incSId.value = isEdit ? (stream.id || '') : '';
    dom.incSName.value = isEdit ? (stream.name || '') : '';
    dom.incSMode.value = isEdit ? (stream.mode || 'monthly') : 'monthly';
    dom.incSAmount.value = isEdit ? String(stream.amount || '') : '';
    dom.incSDays.value = isEdit ? String(stream.workDaysPerMonth || 22) : '22';
    dom.incSStart.value = isEdit ? (stream.startTime || '09:00') : '09:00';
    dom.incSEnd.value = isEdit ? (stream.endTime || '17:00') : '17:00';
    if (dom.incSBell) dom.incSBell.checked = isEdit ? (stream.workBell !== false) : true;
    updateStreamRatePreview();
    setTimeout(function () { dom.incSName.focus(); }, 20);
  }

  function renderIncomeManager() {
    if (!dom.incStreamList || !dom.incEntryList) return;
    var sum = Storage.computeIncomeSummary(store.income, new Date());
    dom.incMgrToday.textContent = formatMoney(sum.todayTotal);
    dom.incMgrTodaySub.textContent = '固定实时 ' + formatMoney(sum.streamsToday) + ' · 自定义 ' + formatMoney(sum.customToday);
    dom.incMgrMonthLbl.textContent = sum.monthKey;
    dom.incMgrMonth.textContent = formatMoney(sum.monthTotal);
    dom.incMgrMonthSub.textContent = '固定累计 ' + formatMoney(sum.streamsMonth) + ' · 自定义 ' + formatMoney(sum.customMonth);

    // Streams list
    var streams = (store.income && Array.isArray(store.income.streams)) ? store.income.streams : [];
    dom.incStreamList.innerHTML = '';
    if (!streams.length) {
      dom.incStreamList.innerHTML = '<li class="todo-empty"><span class="mono">NO FIXED STREAM</span>点击右上角「+ 添加固定收入」配置月薪/日薪，封面即每 2 秒实时跳动累计</li>';
    } else {
      streams.forEach(function (s) {
        var bInfo = sum.breakdown.find(function (b) { return b.type === 'stream' && b.id === s.id; });
        var modeDesc = s.mode === 'daily'
          ? ('日薪 ' + formatMoney(s.amount) + '/天')
          : ('月薪 ' + formatMoney(s.amount) + '/月 · ' + (s.workDaysPerMonth || 22) + '天');
        var li = document.createElement('li');
        li.className = 'inc-row';
        li.innerHTML =
          '<span class="inc-row-ico" aria-hidden="true">' + Markdown.escapeHtml(s.icon || '💼') + '</span>' +
          '<div class="inc-row-main">' +
            '<span class="inc-row-title">' + Markdown.escapeHtml(s.name) + '</span>' +
            '<span class="inc-row-meta mono">' + Markdown.escapeHtml(modeDesc + ' · ' + (s.startTime || '09:00') + '–' + (s.endTime || '18:00')) + '</span>' +
          '</div>' +
          '<span class="inc-row-amt mono">今日 ' + formatMoney(bInfo ? bInfo.todayAmount : 0) + '</span>' +
          '<button type="button" class="hc-edit-btn" title="编辑固定收入" aria-label="编辑">✎</button>' +
          '<button type="button" class="hc-del-btn" title="删除固定收入" aria-label="删除">✕</button>';

        li.querySelector('.hc-edit-btn').addEventListener('click', function () { openIncomeStreamForm(s); });
        li.querySelector('.hc-del-btn').addEventListener('click', function () {
          store.income.streams = store.income.streams.filter(function (x) { return x.id !== s.id; });
          Storage.recordDeletedIncomeStream(store, s.id);
          persist();
          renderIncomeManager();
          renderCoverIncomeBar(false);
          showToast('已删除固定收入：' + s.name);
        });
        dom.incStreamList.appendChild(li);
      });
    }

    // Custom entries list
    var allEntries = (store.income && Array.isArray(store.income.entries)) ? store.income.entries.slice() : [];
    allEntries.sort(function (a, b) {
      var da = String(a.date || '') + ' ' + String(a.time || '');
      var db = String(b.date || '') + ' ' + String(b.time || '');
      if (da !== db) return da > db ? -1 : 1;
      return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
    });
    var filtered = allEntries.filter(function (e) {
      if (incomeEntryFilter === 'today') return e.date === sum.todayKey;
      if (incomeEntryFilter === 'month') return String(e.date || '').slice(0, 7) === sum.monthKey;
      return true;
    });

    dom.incEntryList.innerHTML = '';
    if (!filtered.length) {
      dom.incEntryList.innerHTML = '<li class="todo-empty"><span class="mono">NO INCOME ENTRY</span>当前范围暂无自定义收入记录，点「+ 记一笔」快速添加</li>';
    } else {
      filtered.forEach(function (e) {
        var li = document.createElement('li');
        li.className = 'inc-row';
        li.innerHTML =
          '<span class="inc-row-ico" aria-hidden="true">' + Markdown.escapeHtml(e.icon || '💵') + '</span>' +
          '<div class="inc-row-main">' +
            '<span class="inc-row-title">' + Markdown.escapeHtml((e.category ? ('[' + e.category + '] ') : '') + e.title) + '</span>' +
            '<span class="inc-row-meta mono">' + Markdown.escapeHtml((e.date || '') + (e.time ? (' ' + e.time) : '') + (e.note ? (' · ' + e.note) : '')) + '</span>' +
          '</div>' +
          '<span class="inc-row-amt mono">+' + formatMoney(e.amount) + '</span>' +
          '<button type="button" class="hc-edit-btn" title="编辑此笔收入" aria-label="编辑">✎</button>' +
          '<button type="button" class="hc-del-btn" title="删除此笔收入" aria-label="删除">✕</button>';

        li.querySelector('.hc-edit-btn').addEventListener('click', function () { openIncomeEntryModal(e); });
        li.querySelector('.hc-del-btn').addEventListener('click', function () {
          store.income.entries = store.income.entries.filter(function (x) { return x.id !== e.id; });
          Storage.recordDeletedIncomeEntry(store, e.id);
          persist();
          renderIncomeManager();
          renderCoverIncomeBar(false);
          showToast('已删除收入记录：' + e.title);
        });
        dom.incEntryList.appendChild(li);
      });
    }
  }

  function openIncomeManagerModal() {
    if (!dom.incMgrDialog) return;
    renderIncomeManager();
    dom.incMgrDialog.showModal();
  }

  function initIncomeModule() {
    var initSum = renderCoverIncomeBar(false);
    checkWorkBellAlerts(initSum);
    if (incomeTickerTimer) clearInterval(incomeTickerTimer);
    // Live 2-second update for real-time daily/monthly totals + work start/end popup alerts
    incomeTickerTimer = setInterval(function () {
      var sum = Storage.computeIncomeSummary(store.income, new Date());
      checkWorkBellAlerts(sum);
      if (document.visibilityState === 'hidden') return;
      if (activeView === 'cover' || (dom.incMgrDialog && dom.incMgrDialog.open)) {
        renderCoverIncomeBar(true);
      }
    }, 2000);
  }

  function initReminderModule() {
    if (!Reminder) return;
    Reminder.startScheduler({
      getStore: function () { return store; },
      onFire: handleReminderFire
    });
  }

  function copyMarkdown() {
    var text = Markdown.generate(selectedDate, currentDay(), buildMarkdownOpts());
    function done() {
      dom.copyMdText.textContent = '已复制 ✓';
      showToast('已复制 Markdown 到剪贴板', 'success');
      setTimeout(function () { dom.copyMdText.textContent = '复制'; }, 1800);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { showToast('请切至源码手动复制', 'warn'); }
      document.body.removeChild(ta);
    }
  }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function setSoundscape(mode) {
    AudioEngine.startAmbient(mode);
    document.querySelectorAll('.sound-pill').forEach(function (b) { b.classList.toggle('active', b.dataset.sound === mode); });
    dom.audioEq.classList.toggle('playing', mode !== 'off');
  }

  function startClock() {
    function tick() {
      var now = new Date();
      dom.kpiClock.textContent = Storage.pad2(now.getHours()) + ':' + Storage.pad2(now.getMinutes()) + ':' + Storage.pad2(now.getSeconds());
      if (Food) {
        var slot = Food.getCurrentSlot(now);
        if (slot.key !== lastSlotKey) {
          lastSlotKey = slot.key;
          coverFoodPick = null;
          if (dom.navFoodLabel) dom.navFoodLabel.textContent = slot.title;
          if (activeView === 'cover') renderCoverFoodCard();
          if (activeView === 'food' && foodMealMode === 'auto') renderFoodView(true);
        }
      }
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ========================================================================
     Event Binding
     ======================================================================== */

  function bindEvents() {
    // Cover Navigation & Back-to-Cover
    dom.brandHome.addEventListener('click', function () { switchView('cover'); });
    dom.btnBackCover.addEventListener('click', function () { switchView('cover'); });

    document.querySelectorAll('.nav-tab, .mob-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchView(btn.dataset.view);
        if (window.innerWidth <= 860) window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    document.querySelectorAll('.brief-pill[data-goto]').forEach(function (btn) {
      btn.addEventListener('click', function () { switchView(btn.dataset.goto); });
    });

    // Grand Cover Bento Cards -> Click enters secondary view
    document.querySelectorAll('.cover-card[data-open-view]').forEach(function (card) {
      card.addEventListener('click', function () {
        switchView(card.dataset.openView);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          switchView(card.dataset.openView);
        }
      });
    });

    // Daily & Monthly Income Bar + Quick-Add & Manager Modals
    if (dom.btnCoverAddIncome) {
      dom.btnCoverAddIncome.addEventListener('click', function () { openIncomeEntryModal(null); });
    }
    if (dom.btnCoverIncomeOpen) {
      dom.btnCoverIncomeOpen.addEventListener('click', openIncomeManagerModal);
    }
    if (dom.btnCoverIncomeMgr) {
      dom.btnCoverIncomeMgr.addEventListener('click', openIncomeManagerModal);
    }
    if (dom.coverIncTicker) {
      dom.coverIncTicker.addEventListener('click', openIncomeManagerModal);
    }
    if (dom.coverIncSummaryTrigger) {
      dom.coverIncSummaryTrigger.addEventListener('click', openIncomeManagerModal);
    }

    if (dom.incEntryDialog) {
      dom.btnCloseIncEntry.addEventListener('click', function () { dom.incEntryDialog.close(); });
      dom.btnCancelIncEntry.addEventListener('click', function () { dom.incEntryDialog.close(); });
      dom.incEntryDialog.addEventListener('click', function (e) { if (e.target === dom.incEntryDialog) dom.incEntryDialog.close(); });
      dom.incQuickAmts.querySelectorAll('[data-inc-amt]').forEach(function (b) {
        b.addEventListener('click', function () {
          var cur = Number(dom.incEAmount.value) || 0;
          var add = Number(b.dataset.incAmt) || 0;
          dom.incEAmount.value = String(Math.round((cur + add) * 100) / 100);
        });
      });
      dom.incCatBar.querySelectorAll('[data-inc-cat]').forEach(function (b) {
        b.addEventListener('click', function () {
          dom.incECat.value = b.dataset.incCat;
          incEntryIcon = b.dataset.incIco || '💵';
          if (!dom.incETitle.value.trim()) dom.incETitle.value = b.dataset.incCat + '入账';
        });
      });
      dom.formIncEntry.addEventListener('submit', function (e) {
        e.preventDefault();
        var amt = Math.round((Number(dom.incEAmount.value) || 0) * 100) / 100;
        var title = (dom.incETitle.value || '').trim();
        var date = dom.incEDate.value || Storage.todayKey();
        if (amt <= 0 || !title) { showToast('请输入大于 0 的金额与收入名称', 'warn'); return; }
        if (!store.income || typeof store.income !== 'object') store.income = Storage.defaultIncomeState();
        var editId = (dom.incEId.value || '').trim();
        var existing = editId ? store.income.entries.find(function (x) { return x.id === editId; }) : null;
        if (existing) {
          Object.assign(existing, {
            amount: amt,
            title: title,
            category: (dom.incECat.value || '其他').trim(),
            icon: incEntryIcon,
            date: date,
            note: (dom.incENote.value || '').trim(),
            updatedAt: Date.now()
          });
          showToast('已更新收入：' + title + ' ' + formatMoney(amt), 'success');
        } else {
          store.income.entries.unshift({
            id: Storage.uid('inc_e'),
            amount: amt,
            title: title,
            category: (dom.incECat.value || '其他').trim(),
            icon: incEntryIcon,
            date: date,
            time: formatHHMM(new Date()),
            note: (dom.incENote.value || '').trim(),
            updatedAt: Date.now()
          });
          showToast('💰 已记入收入 +' + formatMoney(amt) + '（' + title + '）', 'success');
        }
        persist();
        dom.incEntryDialog.close();
        renderCoverIncomeBar(false);
        if (dom.incMgrDialog && dom.incMgrDialog.open) renderIncomeManager();
      });
    }

    if (dom.incMgrDialog) {
      dom.btnCloseIncMgr.addEventListener('click', function () { dom.incMgrDialog.close(); });
      dom.incMgrDialog.addEventListener('click', function (e) { if (e.target === dom.incMgrDialog) dom.incMgrDialog.close(); });
      dom.btnMgrAddEntry.addEventListener('click', function () { openIncomeEntryModal(null); });
      dom.btnToggleStreamForm.addEventListener('click', function () {
        if (dom.formIncStream.classList.contains('hidden')) openIncomeStreamForm(null);
        else dom.formIncStream.classList.add('hidden');
      });
      dom.btnCancelStreamForm.addEventListener('click', function () { dom.formIncStream.classList.add('hidden'); });
      [dom.incSAmount, dom.incSMode, dom.incSDays, dom.incSStart, dom.incSEnd].forEach(function (el) {
        if (el) el.addEventListener('input', updateStreamRatePreview);
        if (el) el.addEventListener('change', updateStreamRatePreview);
      });
      if (dom.btnIncS8h) {
        dom.btnIncS8h.addEventListener('click', function () {
          dom.incSStart.value = '09:00';
          dom.incSEnd.value = '17:00';
          dom.incSDays.value = '22';
          updateStreamRatePreview();
        });
      }
      dom.btnIncS24h.addEventListener('click', function () {
        dom.incSStart.value = '00:00';
        dom.incSEnd.value = '23:59';
        dom.incSDays.value = '30';
        updateStreamRatePreview();
        showToast('已设为全天 24 小时计薪（每 2 秒全天候跳动）');
      });
      if (dom.btnTestWorkStart) {
        dom.btnTestWorkStart.addEventListener('click', function () {
          var sum = Storage.computeIncomeSummary(store.income, new Date());
          showWorkBellPopup('start', sum.primaryStream, sum);
        });
      }
      if (dom.btnTestWorkEnd) {
        dom.btnTestWorkEnd.addEventListener('click', function () {
          var sum = Storage.computeIncomeSummary(store.income, new Date());
          showWorkBellPopup('end', sum.primaryStream, sum);
        });
      }
      dom.formIncStream.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = (dom.incSName.value || '').trim();
        var amt = Math.round((Number(dom.incSAmount.value) || 0) * 100) / 100;
        if (!name || amt <= 0) { showToast('请填写项目名称和有效金额', 'warn'); return; }
        if (!store.income || typeof store.income !== 'object') store.income = Storage.defaultIncomeState();
        var editId = (dom.incSId.value || '').trim();
        var mode = dom.incSMode.value === 'daily' ? 'daily' : 'monthly';
        var days = Math.max(1, Math.min(31, Number(dom.incSDays.value) || 22));
        var startTime = dom.incSStart.value || '09:00';
        var endTime = dom.incSEnd.value || '17:00';
        var workBell = dom.incSBell ? dom.incSBell.checked : true;
        var existing = editId ? store.income.streams.find(function (x) { return x.id === editId; }) : null;
        if (existing) {
          Object.assign(existing, { name: name, mode: mode, amount: amt, workDaysPerMonth: days, startTime: startTime, endTime: endTime, workBell: workBell, updatedAt: Date.now() });
          showToast('已更新固定收入：' + name, 'success');
        } else {
          store.income.streams.push({
            id: Storage.uid('inc_s'),
            name: name,
            icon: mode === 'daily' ? '📆' : '💼',
            mode: mode,
            amount: amt,
            workDaysPerMonth: days,
            startTime: startTime,
            endTime: endTime,
            workBell: workBell,
            enabled: true,
            updatedAt: Date.now()
          });
          showToast('已添加固定收入：' + name + '（封面每 2 秒计薪' + (workBell ? ' + 到点上下班弹窗' : '') + '）', 'success');
        }
        persist();
        dom.formIncStream.classList.add('hidden');
        renderIncomeManager();
        renderCoverIncomeBar(false);
      });
      dom.incMgrDialog.querySelectorAll('[data-inc-filter]').forEach(function (b) {
        b.addEventListener('click', function () {
          incomeEntryFilter = b.dataset.incFilter || 'month';
          dom.incMgrDialog.querySelectorAll('[data-inc-filter]').forEach(function (x) { x.classList.toggle('active', x === b); });
          renderIncomeManager();
        });
      });
    }

    if (dom.workBellDialog) {
      dom.btnWorkBellOk.addEventListener('click', function () { dom.workBellDialog.close(); });
      dom.btnWorkBellAdd.addEventListener('click', function () {
        dom.workBellDialog.close();
        openIncomeEntryModal(null);
      });
      dom.workBellDialog.addEventListener('click', function (e) { if (e.target === dom.workBellDialog) dom.workBellDialog.close(); });
    }

    // Real-Time Rates Events (Cover Ticker Strip + View 6 Converter & Filters)
    if (dom.btnCoverRatesOpen) dom.btnCoverRatesOpen.addEventListener('click', function () { switchView('rates'); });

    // Weather Pill Hover Preview + Click-to-Secondary-Page (#view-weather) Events
    if (dom.weatherAnchor && dom.btnCoverWeather && dom.weatherPopover) {
      dom.weatherAnchor.addEventListener('mouseenter', function () {
        if (window.innerWidth > 860) openWeatherPopover(false);
      });
      dom.weatherAnchor.addEventListener('mouseleave', function () {
        scheduleCloseWeather();
      });
      // Clicking weather pill opens the full Weather Details secondary view
      dom.btnCoverWeather.addEventListener('click', function (e) {
        e.stopPropagation();
        closeWeatherPopover();
        switchView('weather');
      });
      // Clicking "详情页 →" or anywhere on the popover preview body navigates to #view-weather
      if (dom.btnWxOpenDetail) {
        dom.btnWxOpenDetail.addEventListener('click', function (e) {
          e.stopPropagation();
          closeWeatherPopover();
          switchView('weather');
        });
      }
      dom.weatherPopover.addEventListener('click', function (e) {
        if (e.target.closest('.wx-pop-actions') || e.target.closest('.wx-city-panel') || e.target.closest('.wx-pop-city-btn')) {
          return;
        }
        closeWeatherPopover();
        switchView('weather');
      });
      if (dom.btnWxClose) dom.btnWxClose.addEventListener('click', function (e) { e.stopPropagation(); closeWeatherPopover(); });
      if (dom.weatherBackdrop) dom.weatherBackdrop.addEventListener('click', function () { closeWeatherPopover(); });
      if (dom.btnWxRefresh) dom.btnWxRefresh.addEventListener('click', function (e) { e.stopPropagation(); triggerWeatherRefresh(true); });
      if (dom.btnWxCityToggle) dom.btnWxCityToggle.addEventListener('click', function (e) { e.stopPropagation(); toggleWeatherCitySearch(); });
      if (dom.btnWxCityName) dom.btnWxCityName.addEventListener('click', function (e) { e.stopPropagation(); toggleWeatherCitySearch(); });
      if (dom.btnWxAutoLoc) {
        dom.btnWxAutoLoc.addEventListener('click', function (e) {
          e.stopPropagation();
          store.settings.weatherCity = null;
          lastWeatherCityKey = 'auto';
          persist();
          dom.wxCityPanel.classList.add('hidden');
          dom.wxCityInput.value = '';
          triggerWeatherRefresh(true, { forceGps: true });
        });
      }
      if (dom.wxCityInput) {
        dom.wxCityInput.addEventListener('input', function () {
          var q = dom.wxCityInput.value.trim();
          if (weatherSearchTimer) clearTimeout(weatherSearchTimer);
          weatherSearchTimer = setTimeout(function () {
            if (!Weather) return;
            if (!q) {
              renderWeatherActiveProvinceList(dom.wxProvBar, dom.wxCityResults);
              return;
            }
            Weather.searchCities(q).then(renderWeatherCityOptions);
          }, 150);
        });
      }
      document.addEventListener('click', function (e) {
        if (weatherOpen && dom.weatherAnchor && !dom.weatherAnchor.contains(e.target)) {
          closeWeatherPopover();
        }
      });
    }

    // View 7: Full Weather Details Secondary Page Controls
    if (dom.btnWxPageRefresh) {
      dom.btnWxPageRefresh.addEventListener('click', function () { triggerWeatherRefresh(true); });
    }
    if (dom.btnWxPageAuto) {
      dom.btnWxPageAuto.addEventListener('click', function () {
        store.settings.weatherCity = null;
        lastWeatherCityKey = 'auto';
        persist();
        if (dom.wxPageCityInput) dom.wxPageCityInput.value = '';
        triggerWeatherRefresh(true, { forceGps: true });
      });
    }
    if (dom.wxPageCityInput) {
      dom.wxPageCityInput.addEventListener('input', function () {
        var q = dom.wxPageCityInput.value.trim();
        if (weatherSearchTimer) clearTimeout(weatherSearchTimer);
        weatherSearchTimer = setTimeout(function () {
          if (!Weather) return;
          if (!q) {
            renderWeatherActiveProvinceList(dom.wxPageProvBar, dom.wxPageCityResults);
            return;
          }
          Weather.searchCities(q).then(function (list) {
            renderWeatherCityOptionsInto(dom.wxPageCityResults, list);
          });
        }, 150);
      });
    }
    if (dom.btnCoverRatesMore) dom.btnCoverRatesMore.addEventListener('click', function () { switchView('rates'); });
    if (dom.btnCoverRatesRefresh) dom.btnCoverRatesRefresh.addEventListener('click', function () { triggerRatesRefresh(true); });
    if (dom.btnRatesRefresh) dom.btnRatesRefresh.addEventListener('click', function () { triggerRatesRefresh(true); });

    document.querySelectorAll('.rc-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        store.settings.ratesColorMode = b.dataset.rcmode === 'intl' ? 'intl' : 'cn';
        applyRatesColorMode();
        persist();
        renderCoverRatesStrip();
        renderRatesView();
      });
    });

    if (dom.convAssetSelect) {
      dom.convAssetSelect.addEventListener('change', function (e) {
        convAssetCode = e.target.value;
        var a = Rates.getAsset(convAssetCode);
        dom.convForeignInput.value = String(a.unit > 1 ? a.unit : (a.code === 'BTC' ? 1 : 100));
        convDirection = 'toCny';
        renderRatesView();
      });
    }
    if (dom.convForeignInput) {
      dom.convForeignInput.addEventListener('input', function () {
        convDirection = 'toCny';
        updateConverter('foreign');
      });
    }
    if (dom.convCnyInput) {
      dom.convCnyInput.addEventListener('input', function () {
        convDirection = 'fromCny';
        updateConverter('cny');
      });
    }
    if (dom.btnConvSwap) {
      dom.btnConvSwap.addEventListener('click', function () {
        convDirection = convDirection === 'toCny' ? 'fromCny' : 'toCny';
        if (convDirection === 'fromCny') {
          dom.convCnyInput.focus();
          dom.convCnyInput.select();
        } else {
          dom.convForeignInput.focus();
          dom.convForeignInput.select();
        }
        updateConverter(convDirection === 'fromCny' ? 'cny' : 'foreign');
      });
    }
    document.querySelectorAll('.conv-preset-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var amt = b.dataset.amt;
        if (convDirection === 'fromCny') {
          dom.convCnyInput.value = amt;
          updateConverter('cny');
        } else {
          dom.convForeignInput.value = amt;
          updateConverter('foreign');
        }
      });
    });
    document.querySelectorAll('.rf-pill').forEach(function (b) {
      b.addEventListener('click', function () {
        ratesFilter = b.dataset.rf;
        renderRatesView();
      });
    });
    if (dom.ratesSearch) {
      dom.ratesSearch.addEventListener('input', function (e) {
        ratesSearch = e.target.value;
        renderRatesView();
      });
    }

    // Inline Cover Pomodoro Toggle & Cover "+ 新增待办"
    dom.btnCoverTimerToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleTimer();
    });
    if (dom.btnCoverNewTodo) {
      dom.btnCoverNewTodo.addEventListener('click', function (e) {
        e.stopPropagation();
        openTodoModal(null, selectedDate);
      });
    }
    if (dom.btnOpenTodoModal) {
      dom.btnOpenTodoModal.addEventListener('click', function () {
        openTodoModal(null, selectedDate);
      });
    }

    // Todo Add/Edit Modal Events
    dom.btnCloseTodoModal.addEventListener('click', function () { dom.todoModal.close(); });
    dom.btnCancelTodoModal.addEventListener('click', function () { dom.todoModal.close(); });
    dom.todoModal.addEventListener('click', function (e) { if (e.target === dom.todoModal) dom.todoModal.close(); });

    dom.tdChNotify.addEventListener('change', function (e) {
      if (e.target.checked && Reminder) {
        Reminder.requestNotificationPermission().then(function (perm) {
          if (perm === 'denied') showToast('浏览器通知权限已被拒绝，请在地址栏开启', 'warn');
          else if (perm === 'granted') showToast('浏览器系统通知已授权', 'success');
        });
      }
    });

    dom.tdChEmail.addEventListener('change', function (e) {
      if (e.target.checked && !(store.settings.notifyEmail || '').trim()) {
        showToast('提示：请记得在右上角「设置」里填写收件邮箱', 'warn');
      }
    });

    dom.btnTodoExportIcs.addEventListener('click', function () {
      var draft = readTodoModalDraft();
      if (!draft.title) { showToast('请先填写待办内容', 'warn'); dom.tdInTitle.focus(); return; }
      if (!draft.dueTime) { showToast('请先选择提醒时间再导出日历', 'warn'); dom.tdInTime.focus(); return; }
      var icsContent = Reminder.buildIcs(draft, selectedDate);
      downloadFile((draft.dueDate || selectedDate) + '-' + draft.title.slice(0, 16) + '.ics', icsContent, 'text/calendar;charset=utf-8');
      showToast('已生成 .ics 日程文件，打开即可写入手机/电脑系统日历', 'success');
    });

    dom.formTodoModal.addEventListener('submit', function (e) {
      e.preventDefault();
      var draft = readTodoModalDraft();
      if (!draft.title) return;

      var origId = dom.tdInId.value;
      var origDate = dom.tdInOrigDate.value;
      var targetDate = draft.dueDate || selectedDate;
      var targetDay = Storage.ensureDay(store, targetDate);

      if (origId && origDate) {
        var oldDay = Storage.ensureDay(store, origDate);
        var existing = oldDay.tasks.find(function (x) { return x.id === origId; });
        if (existing) {
          Object.assign(existing, {
            title: draft.title,
            dueDate: targetDate,
            dueTime: draft.dueTime,
            leadMin: draft.leadMin,
            priority: draft.priority,
            est: draft.est,
            channels: draft.channels,
            note: draft.note,
            remindedKey: null,
            snoozeUntil: null,
            updatedAt: Date.now()
          });
          if (origDate !== targetDate) {
            oldDay.tasks = oldDay.tasks.filter(function (x) { return x.id !== origId; });
            if (oldDay.lockedTaskId === origId) oldDay.lockedTaskId = null;
            targetDay.tasks.unshift(existing);
          }
        }
      } else {
        var newTask = {
          id: draft.id,
          title: draft.title,
          dueDate: targetDate,
          dueTime: draft.dueTime,
          leadMin: draft.leadMin,
          priority: draft.priority,
          est: draft.est,
          donePomos: 0,
          done: false,
          channels: draft.channels,
          note: draft.note,
          remindedKey: null,
          snoozeUntil: null,
          createdAt: targetDate,
          updatedAt: Date.now()
        };
        targetDay.tasks.unshift(newTask);
        if (!targetDay.lockedTaskId) targetDay.lockedTaskId = newTask.id;
      }

      persist();
      dom.todoModal.close();
      if (targetDate !== selectedDate) {
        selectDate(targetDate);
      } else {
        renderAll();
      }
      showToast(origId ? '待办已更新（已存本地，点击同步或等待 1 分钟自动合并）' : ('已新增待办' + (draft.dueTime ? ('（⏰ ' + draft.dueTime + ' 提醒）') : '')), 'success');
    });

    // Strong Reminder Alert Dialog Actions
    dom.btnRemComplete.addEventListener('click', function () {
      if (activeAlertTask) {
        activeAlertTask.done = true;
        activeAlertTask.snoozeUntil = null;
        persist();
        renderAll();
        showToast('已完成待办：' + activeAlertTask.title, 'success');
      }
      closeReminderAlert();
    });

    dom.btnRemSnooze5.addEventListener('click', function () {
      if (activeAlertTask) {
        activeAlertTask.snoozeUntil = Date.now() + 5 * 60000;
        activeAlertTask.remindedKey = null;
        persist();
        renderAll();
        showToast('已推迟 5 分钟后再次提醒');
      }
      closeReminderAlert();
    });

    dom.btnRemSnooze15.addEventListener('click', function () {
      if (activeAlertTask) {
        activeAlertTask.snoozeUntil = Date.now() + 15 * 60000;
        activeAlertTask.remindedKey = null;
        persist();
        renderAll();
        showToast('已推迟 15 分钟后再次提醒');
      }
      closeReminderAlert();
    });

    dom.btnRemDismiss.addEventListener('click', closeReminderAlert);
    dom.remAlertDialog.addEventListener('cancel', closeReminderAlert);

    // Inline Cover "今日吃什么" Quick-Roll & Quick-Eat (don't navigate away)
    dom.btnCoverFoodRoll.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!Food) return;
      var slot = Food.getCurrentSlot();
      var candidates = Food.getFilteredDishes(store.food, slot.key, 'all', '', false);
      if (!candidates.length) candidates = Food.getFilteredDishes(store.food, 'all', 'all', '', false);
      var recent = Food.getRecentEatenNames(store, Storage.todayKey());
      // Avoid picking exact same suggestion twice in a row if pool > 1
      var pool = (coverFoodPick && candidates.length > 1)
        ? candidates.filter(function (c) { return c.id !== coverFoodPick.id; })
        : candidates;
      coverFoodPick = Food.pickWeightedDish(pool, recent);
      renderCoverFoodCard();
      if (store.settings.soundChime) AudioEngine.playChime('breakDone');
    });

    dom.btnCoverFoodEat.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!coverFoodPick) return;
      recordMeal(coverFoodPick, Food.getCurrentSlot().targetMeal);
      coverFoodPick = null;
      renderCoverFoodCard();
    });

    dom.miniPomoPill.addEventListener('click', function () {
      if (activeView !== 'workspace') switchView('workspace');
      else toggleTimer();
    });

    if (dom.themePickerMenu && dom.themePickerMenu.parentNode !== document.body) {
      document.body.appendChild(dom.themePickerMenu);
    }

    function positionThemePicker() {
      if (!dom.btnToggleTheme || !dom.themePickerMenu) return;
      var r = dom.btnToggleTheme.getBoundingClientRect();
      var menuW = Math.min(268, window.innerWidth - 24);
      var left = Math.min(window.innerWidth - menuW - 12, Math.max(12, r.right - menuW));
      dom.themePickerMenu.style.top = (r.bottom + 8) + 'px';
      dom.themePickerMenu.style.left = left + 'px';
      dom.themePickerMenu.style.right = 'auto';
    }

    function closeThemePicker() {
      if (!dom.themePickerMenu) return;
      dom.themePickerMenu.classList.add('hidden');
      if (dom.btnToggleTheme) dom.btnToggleTheme.setAttribute('aria-expanded', 'false');
    }

    dom.btnToggleTheme.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!dom.themePickerMenu) return;
      var willOpen = dom.themePickerMenu.classList.contains('hidden');
      if (willOpen) positionThemePicker();
      dom.themePickerMenu.classList.toggle('hidden', !willOpen);
      dom.btnToggleTheme.setAttribute('aria-expanded', String(willOpen));
    });

    if (dom.themePickerMenu) {
      dom.themePickerMenu.addEventListener('click', function (e) {
        var opt = e.target.closest('.theme-opt[data-visual-style]');
        if (!opt) return;
        var key = opt.dataset.visualStyle;
        var cfg = applyVisualStyle(key);
        persist();
        closeThemePicker();
        if (activeView === 'world') renderWorldView();
        if (activeView === 'cover') renderCoverView();
        if (activeView === 'food' && foodWheel) foodWheel.draw();
        showToast('已切换风格：' + cfg.label, 'success');
      });
    }

    document.addEventListener('click', function (e) {
      if (!dom.themePickerWrap || !dom.themePickerMenu || dom.themePickerMenu.classList.contains('hidden')) return;
      if (!dom.themePickerWrap.contains(e.target) && !dom.themePickerMenu.contains(e.target)) closeThemePicker();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeThemePicker();
    });

    // Date Switcher
    dom.btnPrevDay.addEventListener('click', function () { selectDate(Storage.offsetDateKey(selectedDate, -1)); });
    dom.btnNextDay.addEventListener('click', function () { selectDate(Storage.offsetDateKey(selectedDate, 1)); });
    dom.datePicker.addEventListener('change', function (e) { if (e.target.value) selectDate(e.target.value); });
    dom.btnJumpToday.addEventListener('click', function () { selectDate(Storage.todayKey()); });

    dom.btnClearDemo.addEventListener('click', function () {
      store = Storage.createEmptyStore(store.settings, store.news, store.worldEvents, store.food, store.habits, store.countdowns, store.income);
      persist(); selectedDate = Storage.todayKey(); resetTimer(); renderAll();
      showToast('已清空示例待办，开始你的真实记录！', 'success');
    });

    // Pomodoro & Audio
    document.querySelectorAll('.mode-pill').forEach(function (b) { b.addEventListener('click', function () { setTimerMode(b.dataset.mode, false); }); });
    dom.btnTimerToggle.addEventListener('click', toggleTimer);
    dom.btnTimerReset.addEventListener('click', resetTimer);
    dom.btnTimerSkip.addEventListener('click', function () { completePhase(true); });
    dom.btnUnlockTask.addEventListener('click', function () { currentDay().lockedTaskId = null; persist(); renderLockedTarget(); renderTodos(); });

    document.querySelectorAll('.sound-pill').forEach(function (b) { b.addEventListener('click', function () { setSoundscape(b.dataset.sound); }); });
    dom.audioVolume.value = store.settings.ambientVolume;
    dom.audioVolVal.textContent = store.settings.ambientVolume + '%';
    AudioEngine.setVolume(store.settings.ambientVolume);
    dom.audioVolume.addEventListener('input', function (e) {
      var v = Number(e.target.value); dom.audioVolVal.textContent = v + '%';
      store.settings.ambientVolume = v; AudioEngine.setVolume(v); persist();
    });

    // Todos
    document.querySelectorAll('.cover-scope-btn').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        coverTodoScope = b.dataset.coverScope === 'day' ? 'day' : 'all';
        document.querySelectorAll('.cover-scope-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderCoverView();
      });
    });
    document.querySelectorAll('.scope-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        todoScope = b.dataset.scope === 'day' ? 'day' : 'all';
        document.querySelectorAll('.scope-tab').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderTodos();
      });
    });
    document.querySelectorAll('.filter-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        todoFilter = b.dataset.filter;
        document.querySelectorAll('.filter-tab').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderTodos();
      });
    });
    document.querySelectorAll('.prio-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        newTaskPriority = b.dataset.prio;
        document.querySelectorAll('.prio-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
      });
    });
    dom.btnEstMinus.addEventListener('click', function () { newTaskEst = Math.max(1, newTaskEst - 1); dom.todoEstVal.textContent = String(newTaskEst); });
    dom.btnEstPlus.addEventListener('click', function () { newTaskEst = Math.min(12, newTaskEst + 1); dom.todoEstVal.textContent = String(newTaskEst); });
    dom.todoAddForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = dom.todoInput.value.trim(); if (!title) return;
      var day = currentDay();
      var t = { id: Storage.uid('t'), title: title, priority: newTaskPriority, est: newTaskEst, donePomos: 0, done: false, createdAt: selectedDate, updatedAt: Date.now() };
      day.tasks.unshift(t); if (!day.lockedTaskId) day.lockedTaskId = t.id;
      dom.todoInput.value = ''; persist(); renderAll();
    });
    dom.btnRolloverAccept.addEventListener('click', function () {
      var pending = Storage.getYesterdayUnfinished(store, selectedDate);
      var day = currentDay();
      pending.forEach(function (old) {
        day.tasks.push({ id: Storage.uid('t'), title: old.title, priority: old.priority || 'P1', est: old.est || 1, donePomos: 0, done: false, createdAt: selectedDate });
      });
      day.rolloverDismissed = true; persist(); renderAll();
      showToast('已结转昨日 ' + pending.length + ' 项未完成任务', 'success');
    });
    dom.btnRolloverDismiss.addEventListener('click', function () { currentDay().rolloverDismissed = true; persist(); renderRollover(); });

    // Habits & Countdowns Modals (Add/Edit + Built-in Presets + Statutory Holidays)
    if (dom.btnOpenAddHabit && dom.addHabitDialog) {
      dom.btnOpenAddHabit.addEventListener('click', function () { openHabitModal(null); });
      dom.btnCloseAddHabit.addEventListener('click', function () { dom.addHabitDialog.close(); });
      dom.btnCancelAddHabit.addEventListener('click', function () { dom.addHabitDialog.close(); });
      dom.addHabitDialog.addEventListener('click', function (e) { if (e.target === dom.addHabitDialog) dom.addHabitDialog.close(); });
      dom.hbEmojiBar.querySelectorAll('.hc-emoji-btn').forEach(function (b) {
        b.addEventListener('click', function () { dom.hbInIcon.value = b.dataset.emoji; });
      });
      if (dom.hbPresetBar) {
        dom.hbPresetBar.querySelectorAll('[data-hb-preset]').forEach(function (b) {
          b.addEventListener('click', function () {
            var p = Storage.HABIT_PRESETS.find(function (x) { return x.key === b.dataset.hbPreset; });
            if (!p) return;
            dom.hbInName.value = p.name;
            dom.hbInTarget.value = String(p.target);
            dom.hbInStep.value = String(p.step);
            dom.hbInUnit.value = p.unit;
            dom.hbInIcon.value = p.icon;
            dom.hbInColor.value = p.color;
          });
        });
      }
      dom.formAddHabit.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = (dom.hbInName.value || '').trim();
        if (!name) return;
        var editId = (dom.hbInId.value || '').trim();
        var target = Math.max(1, Number(dom.hbInTarget.value) || 1);
        var step = Math.max(1, Number(dom.hbInStep.value) || 1);
        var unit = (dom.hbInUnit.value || '次').trim();
        var icon = (dom.hbInIcon.value || '🎯').trim();
        var color = dom.hbInColor.value || 'green';

        if (!Array.isArray(store.habits)) store.habits = [];
        var existing = editId ? store.habits.find(function (x) { return x.id === editId; }) : null;
        if (existing) {
          Object.assign(existing, { name: name, target: target, step: step, unit: unit, icon: icon, color: color, updatedAt: Date.now() });
          // Recompute done status on current day in case target changed
          var curDay = currentDay();
          if (curDay.habitChecks && curDay.habitChecks[existing.id]) {
            var rec = curDay.habitChecks[existing.id];
            var curVal = typeof rec.value === 'number' ? rec.value : (rec.done ? target : 0);
            rec.value = curVal;
            rec.done = curVal >= target;
            rec.updatedAt = Date.now();
          }
          showToast('已更新习惯：' + name + '（目标 ' + target + unit + ' · 每次 +' + step + unit + '）', 'success');
        } else {
          store.habits.push({
            id: Storage.uid('hb'),
            name: name,
            icon: icon,
            color: color,
            target: target,
            step: step,
            unit: unit,
            updatedAt: Date.now()
          });
          showToast('已添加每日习惯：' + name, 'success');
        }
        persist();
        dom.addHabitDialog.close();
        renderHabits();
        renderMarkdown();
      });
    }

    if (dom.btnOpenAddCountdown && dom.addCdDialog) {
      dom.btnOpenAddCountdown.addEventListener('click', function () { openCountdownModal(null); });
      dom.btnCloseAddCd.addEventListener('click', function () { dom.addCdDialog.close(); });
      dom.btnCancelAddCd.addEventListener('click', function () { dom.addCdDialog.close(); });
      dom.addCdDialog.addEventListener('click', function (e) { if (e.target === dom.addCdDialog) dom.addCdDialog.close(); });
      dom.cdEmojiBar.querySelectorAll('.hc-emoji-btn').forEach(function (b) {
        b.addEventListener('click', function () { dom.cdInIcon.value = b.dataset.emoji; });
      });
      if (dom.cdHolidayBar) {
        dom.cdHolidayBar.querySelectorAll('[data-cd-hol]').forEach(function (b) {
          b.addEventListener('click', function () {
            var key = b.dataset.cdHol;
            var h = Storage.CN_HOLIDAY_CALENDAR && Storage.CN_HOLIDAY_CALENDAR[key];
            if (!h) return;
            dom.cdInTitle.value = h.title;
            dom.cdInDate.value = Storage.getNextHolidayDate(key, Storage.todayKey());
            dom.cdInRepeat.value = 'holiday';
            dom.cdInHolKey.value = key;
            dom.cdInIcon.value = h.icon;
            dom.cdInColor.value = h.color;
          });
        });
      }
      if (dom.btnCdImportHolidays) {
        dom.btnCdImportHolidays.addEventListener('click', function () {
          if (!Array.isArray(store.countdowns)) store.countdowns = [];
          var existingIds = {};
          store.countdowns.forEach(function (c) { existingIds[c.id] = true; });
          var added = 0;
          Storage.defaultHolidayCountdowns().forEach(function (hol) {
            if (!existingIds[hol.id]) {
              if (store.deletedCountdownIds && store.deletedCountdownIds[hol.id]) {
                delete store.deletedCountdownIds[hol.id];
              }
              hol.updatedAt = Date.now();
              store.countdowns.push(hol);
              added += 1;
            }
          });
          persist();
          dom.addCdDialog.close();
          renderCountdowns();
          renderMarkdown();
          showToast(added > 0 ? ('已补齐 ' + added + ' 个国家法定节假日倒数日') : '全部 7 个国家法定节假日已在列表中', 'success');
        });
      }
      dom.formAddCd.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = (dom.cdInTitle.value || '').trim();
        var targetDate = dom.cdInDate.value;
        if (!title || !targetDate) return;
        var editId = (dom.cdInId.value || '').trim();
        var repeat = dom.cdInRepeat.value || 'none';
        var holKey = repeat === 'holiday' ? ((dom.cdInHolKey.value || '').trim() || undefined) : undefined;
        var icon = (dom.cdInIcon.value || '🎉').trim();
        var color = dom.cdInColor.value || 'yellow';

        if (!Array.isArray(store.countdowns)) store.countdowns = [];
        var existing = editId ? store.countdowns.find(function (x) { return x.id === editId; }) : null;
        if (existing) {
          Object.assign(existing, {
            title: title,
            targetDate: targetDate,
            repeat: repeat,
            holidayKey: holKey,
            icon: icon,
            color: color,
            updatedAt: Date.now()
          });
          showToast('已更新倒数日：' + title, 'success');
        } else {
          store.countdowns.push({
            id: Storage.uid('cd'),
            title: title,
            icon: icon,
            targetDate: targetDate,
            repeat: repeat,
            holidayKey: holKey,
            color: color,
            updatedAt: Date.now()
          });
          showToast('已添加重要倒数日：' + title, 'success');
        }
        persist();
        dom.addCdDialog.close();
        renderCountdowns();
        renderMarkdown();
      });
    }

    dom.toggleYaml.addEventListener('change', function (e) { store.settings.includeYaml = e.target.checked; persist(); renderMarkdown(); });
    dom.toggleBriefing.addEventListener('change', function (e) { store.settings.includeBriefing = e.target.checked; persist(); renderMarkdown(); });
    document.querySelectorAll('.view-tab').forEach(function (b) { b.addEventListener('click', function () { mdViewMode = b.dataset.mdView; renderMarkdown(); }); });
    dom.btnCopyMd.addEventListener('click', copyMarkdown);
    dom.btnExportMd.addEventListener('click', function () {
      var name = selectedDate + '-效率日志.md';
      downloadFile(name, Markdown.generate(selectedDate, currentDay(), buildMarkdownOpts()), 'text/markdown;charset=utf-8');
      showToast('已导出 ' + name, 'success');
    });

    // World Stage
    document.querySelectorAll('.layer-btn').forEach(function (b) {
      b.addEventListener('click', function () { if (worldViewport) worldViewport.setLayer(b.dataset.layer); renderWorldSidebar(); });
    });
    document.querySelectorAll('.region-pill').forEach(function (b) {
      b.addEventListener('click', function () { syncRegionPills(b.dataset.region); if (worldViewport) worldViewport.setRegion(b.dataset.region); });
    });
    dom.toggleGlobeSpin.addEventListener('change', function (e) { if (worldViewport) worldViewport.setAutoRotate(e.target.checked); });
    document.querySelectorAll('.ev-cat-chip').forEach(function (b) {
      b.addEventListener('click', function () {
        eventCatFilter = b.dataset.evCat;
        document.querySelectorAll('.ev-cat-chip').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderWorldSidebar();
      });
    });

    // Add Global News Modal & Live Refresh
    if (dom.btnRefreshWorld) {
      dom.btnRefreshWorld.addEventListener('click', function () {
        refreshGlobalNews(true);
      });
    }
    dom.btnOpenAddEvent.addEventListener('click', function () { dom.addEventDialog.showModal(); });
    dom.btnCloseAddEvent.addEventListener('click', function () { dom.addEventDialog.close(); });
    dom.btnCancelAddEvent.addEventListener('click', function () { dom.addEventDialog.close(); });
    dom.addEventDialog.addEventListener('click', function (e) { if (e.target === dom.addEventDialog) dom.addEventDialog.close(); });
    dom.evInPreset.addEventListener('change', function (e) {
      var p = World.CITY_PRESETS[Number(e.target.value)];
      if (p) { dom.evInLoc.value = p.name; dom.evInLat.value = p.lat; dom.evInLng.value = p.lng; }
    });
    dom.formAddEvent.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = World.CITY_PRESETS[Number(dom.evInPreset.value)] || { region: 'global' };
      var ev = {
        id: Storage.uid('ev'), title: dom.evInTitle.value.trim(), location: dom.evInLoc.value.trim(),
        region: p.region || 'global', lat: Number(dom.evInLat.value) || 0, lng: Number(dom.evInLng.value) || 0,
        category: dom.evInCat.value, impact: '高', time: '今日 ' + formatHHMM(new Date()),
        summary: dom.evInSummary.value.trim(),
        advice: dom.evInAdvice ? dom.evInAdvice.value.trim() : '',
        url: dom.evInUrl ? dom.evInUrl.value.trim() : '',
        source: '手动录入',
        bookmarked: true
      };
      if (!ev.advice && World.generateAdvice) ev.advice = World.generateAdvice(ev);
      store.worldEvents.unshift(ev); selectedEventId = ev.id; persist();
      dom.formAddEvent.reset(); dom.addEventDialog.close();
      renderWorldView(); renderCoverView(); renderBriefStrip(); renderMarkdown();
      if (worldViewport) worldViewport.jumpTo2DForEvent(ev);
      showToast('已添加全球新闻并在地图高亮标注', 'success');
    });

    // News Detail Modal close
    if (dom.btnCloseNewsDetail && dom.newsDetailDialog) {
      dom.btnCloseNewsDetail.addEventListener('click', function () { dom.newsDetailDialog.close(); });
      dom.newsDetailDialog.addEventListener('click', function (e) {
        if (e.target === dom.newsDetailDialog) dom.newsDetailDialog.close();
      });
    }

    // Domestic News Controls
    document.querySelectorAll('.ch-pill').forEach(function (b) {
      b.addEventListener('click', function () {
        newsChannel = b.dataset.ch;
        document.querySelectorAll('.ch-pill').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderNewsView();
      });
    });
    dom.newsSearch.addEventListener('input', function (e) { newsSearch = e.target.value; renderNewsView(); });
    dom.btnRefreshNews.addEventListener('click', function () {
      refreshDomesticNews(true);
    });

    dom.btnOpenAddNews.addEventListener('click', function () { dom.addNewsDialog.showModal(); });
    dom.btnCloseAddNews.addEventListener('click', function () { dom.addNewsDialog.close(); });
    dom.btnCancelAddNews.addEventListener('click', function () { dom.addNewsDialog.close(); });
    dom.addNewsDialog.addEventListener('click', function (e) { if (e.target === dom.addNewsDialog) dom.addNewsDialog.close(); });
    dom.formAddNews.addEventListener('submit', function (e) {
      e.preventDefault();
      store.news.unshift({
        id: Storage.uid('nw'), channel: dom.nwInCh.value, title: dom.nwInTitle.value.trim(),
        summary: dom.nwInSummary.value.trim(), source: dom.nwInSource.value.trim() || '手动收录',
        time: formatHHMM(new Date()), url: dom.nwInUrl.value.trim(), bookmarked: true
      });
      persist(); dom.formAddNews.reset(); dom.addNewsDialog.close();
      renderNewsView(); renderCoverView(); renderBriefStrip(); renderMarkdown();
      showToast('已收录到国内每日新闻并自动收藏', 'success');
    });

    // Almanac Hourly Switch & History Controls
    document.querySelectorAll('.hourly-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        hourlyViewMode = b.dataset.hmode;
        renderHourlyGrid(Almanac.computeAlmanac(selectedDate));
      });
    });
    document.querySelectorAll('.hist-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        historyCatFilter = b.dataset.hcat;
        document.querySelectorAll('.hist-tab').forEach(function (x) { x.classList.toggle('active', x === b); });
        renderHistoryTimeline();
      });
    });
    dom.btnSyncHistory.addEventListener('click', function () { loadHistoryForDate(selectedDate, true); });

    // Food ("今日吃什么") Secondary View Events
    document.querySelectorAll('.meal-tab').forEach(function (b) {
      b.addEventListener('click', function () {
        foodMealMode = b.dataset.meal;
        renderFoodView(true);
      });
    });
    document.querySelectorAll('.food-tag-pill').forEach(function (b) {
      b.addEventListener('click', function () {
        foodTagFilter = b.dataset.ftag;
        renderFoodView(true);
      });
    });
    dom.btnFoodSpin.addEventListener('click', function () {
      if (!foodWheel) return;
      foodWheel.spin(Food.getRecentEatenNames(store, Storage.todayKey()));
    });
    dom.btnFoodShuffle.addEventListener('click', function () {
      refreshFoodWheel(true);
      showToast('已刷新转盘候选菜品');
    });
    dom.btnFoodConfirm.addEventListener('click', function () {
      if (foodPickedDish) recordMeal(foodPickedDish);
    });
    dom.btnFoodRespin.addEventListener('click', function () {
      if (foodWheel) foodWheel.spin(Food.getRecentEatenNames(store, Storage.todayKey()));
    });
    dom.btnFoodBlock.addEventListener('click', function () {
      if (!foodPickedDish) return;
      if (store.food.blockedIds.indexOf(foodPickedDish.id) === -1) store.food.blockedIds.push(foodPickedDish.id);
      var name = foodPickedDish.name;
      foodPickedDish = null;
      persist();
      renderFoodResult(null);
      renderFoodView(true);
      showToast('已屏蔽忌口：' + name);
    });
    document.querySelectorAll('[data-clear-meal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.dataset.clearMeal;
        var day = currentDay();
        if (day.meals) day.meals[key] = null;
        persist();
        renderFoodView(false);
        renderCoverFoodCard();
        renderMarkdown();
      });
    });
    dom.foodSearch.addEventListener('input', function (e) { foodSearch = e.target.value; renderFoodView(false); });
    dom.toggleShowBlocked.addEventListener('change', function (e) { foodShowBlocked = e.target.checked; renderFoodView(false); });

    dom.btnOpenAddFood.addEventListener('click', function () { dom.addFoodDialog.showModal(); });
    dom.btnCloseAddFood.addEventListener('click', function () { dom.addFoodDialog.close(); });
    dom.btnCancelAddFood.addEventListener('click', function () { dom.addFoodDialog.close(); });
    dom.addFoodDialog.addEventListener('click', function (e) { if (e.target === dom.addFoodDialog) dom.addFoodDialog.close(); });
    dom.formAddFood.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = dom.fdInName.value.trim();
      if (!name) return;
      var meals = [];
      dom.formAddFood.querySelectorAll('input[name="fd-meal"]:checked').forEach(function (c) { meals.push(c.value); });
      if (!meals.length) meals = ['lunch', 'dinner'];
      var tags = [];
      dom.formAddFood.querySelectorAll('input[name="fd-tag"]:checked').forEach(function (c) { tags.push(c.value); });
      if (!tags.length) tags = ['takeout'];

      store.food.customDishes.unshift({
        id: Storage.uid('fd'),
        name: name,
        meals: meals,
        tags: tags,
        note: dom.fdInNote.value.trim() || '我的私房宝藏菜',
        custom: true
      });
      persist();
      dom.formAddFood.reset();
      dom.addFoodDialog.close();
      renderFoodView(true);
      showToast('已添加私房菜：' + name, 'success');
    });

    // HUD & Settings
    dom.btnEnterHud.addEventListener('click', function () { dom.hudOverlay.classList.remove('hidden'); });
    dom.btnExitHud.addEventListener('click', function () { dom.hudOverlay.classList.add('hidden'); });
    dom.btnHudToggle.addEventListener('click', toggleTimer);
    dom.btnHudReset.addEventListener('click', resetTimer);
    dom.btnHudSkip.addEventListener('click', function () { completePhase(true); });

    // Cloud Sync Pill & Safe 1-Minute Lossless Merge Sync Actions
    function renderSyncUI(st) {
      if (!dom.btnSyncPill) return;
      dom.btnSyncPill.classList.remove('synced', 'syncing', 'error', 'dirty');
      var auto1m = store.settings.autoSync5s !== false;
      var isDirty = Boolean(st.enabled && st.dirty);

      if (st.status === 'syncing') {
        dom.btnSyncPill.classList.add('syncing');
        dom.syncPillText.textContent = '合并同步中...';
      } else if (st.status === 'error') {
        dom.btnSyncPill.classList.add('error');
        dom.syncPillText.textContent = isDirty ? '● 同步失败 · 重试' : '同步异常';
        dom.syncStatusDesc.textContent = '⚠ ' + (st.lastError || '云端同步失败，当前数据已安全保存在本地。');
      } else if (isDirty) {
        dom.btnSyncPill.classList.add('dirty');
        dom.syncPillText.textContent = '● 待同步 · 点击上传';
        dom.syncStatusDesc.textContent = '📝 检测到本地有 ' + (st.pendingChanges || 1) + ' 处改动尚未上传。点击顶部胶囊或下方「合并并上传」立即同步，' + (auto1m ? '或等待每 1 分钟自动无损合并同步。' : '当前为纯手动确认模式。');
      } else if (st.status === 'synced') {
        dom.btnSyncPill.classList.add('synced');
        var tStr = st.lastSyncAt ? formatHHMM(new Date(st.lastSyncAt)) : '';
        dom.syncPillText.textContent = (auto1m ? '☁ 1分钟同步' : '☁ 已同步') + (tStr ? (' · ' + tStr) : '');
        dom.syncStatusDesc.textContent = '☁ 云端已连接（最近同步 ' + (tStr || '刚刚') + '），采用按 ID 无损合并机制（新增待办绝不清除旧任务），' + (auto1m ? '前台每 1 分钟自动同步。' : '当前为修改后手动确认同步模式。');
      } else {
        dom.syncPillText.textContent = '本地存储';
        dom.syncStatusDesc.textContent = '连接同步口令后，每 1 分钟自动执行「先拉取 → 按 ID 无损合并 → 再上传」（新增待办绝不覆盖旧待办，无改动不消耗 KV 写入额度）。';
      }

      // Floating bottom sync reminder bar when user has unsynced edits
      if (dom.syncDirtyBar) {
        if (!isDirty) {
          dirtyBarDismissedAtCount = 0;
          dom.syncDirtyBar.classList.add('hidden');
        } else if ((st.pendingChanges || 1) > dirtyBarDismissedAtCount) {
          dom.syncDirtyMsg.textContent = auto1m
            ? ('检测到本地修改，点击立即合并同步（或等待 1 分钟自动同步）')
            : ('检测到本地修改，是否立即无损合并同步到云端？');
          dom.syncDirtyBar.classList.remove('hidden');
        }
      }
    }

    function applyCloudDataIfPresent(res, silent) {
      if (res && !res.empty && !res.unchanged && res.data && res.data.days) {
        var cloudTs = Number(res.updatedAt) || 0;
        var merged = Storage.mergeStores(store, res.data);
        merged.updatedAt = Math.max(Number(store.updatedAt) || 0, cloudTs, Date.now());
        store = merged;
        Storage.save(store);
        applyTheme(store.settings.theme);
        if (Weather && weatherCityKey(store.settings.weatherCity) !== lastWeatherCityKey) {
          triggerWeatherRefresh(false);
        }
        if (dom.cfgNotifyEmail && document.activeElement !== dom.cfgNotifyEmail) {
          dom.cfgNotifyEmail.value = store.settings.notifyEmail || '';
        }
        if (dom.cfgAutoSync5s) dom.cfgAutoSync5s.checked = store.settings.autoSync5s !== false;
        selectedEventId = store.worldEvents[0] ? store.worldEvents[0].id : null;
        renderAll();
        if (!silent) showToast('已与云端完成无损合并同步', 'success');
        return true;
      }
      return false;
    }

    function refreshAutoSyncLoop() {
      if (!Sync) return;
      var cfg = Sync.loadConfig();
      if (cfg.enabled && cfg.passphrase && store.settings.autoSync5s !== false && Sync.isCloudCapable()) {
        Sync.startAutoSync();
      } else {
        Sync.stopAutoSync();
      }
    }

    if (Sync) {
      Sync.setLocalStoreProvider(function () { return store; });
      Sync.onStatusChange(renderSyncUI);
      Sync.onRemoteUpdate(function (res) {
        applyCloudDataIfPresent(res, true);
      });

      var syncCfg = Sync.loadConfig();
      if (dom.cfgSyncPass && syncCfg.passphrase) dom.cfgSyncPass.value = syncCfg.passphrase;
      if (dom.cfgAutoSync5s) dom.cfgAutoSync5s.checked = store.settings.autoSync5s !== false;
      if (dom.cfgNotifyEmail) dom.cfgNotifyEmail.value = store.settings.notifyEmail || '';
      renderSyncUI(Sync.getState());

      // Clicking topbar pill: if local changes pending -> sync immediately; otherwise open Settings
      dom.btnSyncPill.addEventListener('click', function () {
        var st = Sync.getState();
        if (st.enabled && st.dirty) {
          Sync.syncNow().then(function () {
            showToast('已无损合并并同步最新改动到云端', 'success');
          }).catch(function (err) {
            showToast(err && err.message ? err.message : '云端同步失败，请稍后重试', 'warn');
          });
        } else {
          dom.btnOpenSettings.click();
        }
      });

      if (dom.btnDirtySyncNow) {
        dom.btnDirtySyncNow.addEventListener('click', function () {
          dom.btnDirtySyncNow.disabled = true;
          Sync.syncNow().then(function () {
            showToast('已无损合并并同步到云端（保留两端全部待办）', 'success');
          }).catch(function (err) {
            showToast(err && err.message ? err.message : '同步失败，改动已安全保存在本地', 'warn');
          }).finally(function () {
            dom.btnDirtySyncNow.disabled = false;
          });
        });
      }
      if (dom.btnDirtySyncLater) {
        dom.btnDirtySyncLater.addEventListener('click', function () {
          dirtyBarDismissedAtCount = Sync.getState().pendingChanges || 1;
          dom.syncDirtyBar.classList.add('hidden');
        });
      }

      dom.cfgAutoSync5s.addEventListener('change', function (e) {
        store.settings.autoSync5s = e.target.checked;
        persist(true);
        refreshAutoSyncLoop();
        renderSyncUI(Sync.getState());
        showToast(e.target.checked ? '已开启前台每 1 分钟自动无损合并同步' : '已切换为纯手动确认同步模式（修改后将提醒你手动上传）');
      });

      dom.btnSaveEmail.addEventListener('click', function () {
        var email = (dom.cfgNotifyEmail.value || '').trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          showToast('请输入正确的邮箱格式', 'warn');
          return;
        }
        store.settings.notifyEmail = email;
        persist(true);
        showToast(email ? '提醒邮箱已保存，点击立即同步或等待 1 分钟自动上传' : '已清空提醒邮箱', 'success');
      });

      dom.btnTestEmail.addEventListener('click', function () {
        var email = (dom.cfgNotifyEmail.value || store.settings.notifyEmail || '').trim();
        if (!email) { showToast('请先填写收件邮箱', 'warn'); dom.cfgNotifyEmail.focus(); return; }
        store.settings.notifyEmail = email;
        persist(true);
        dom.btnTestEmail.disabled = true;
        Sync.sendReminderEmail({
          to: email,
          title: '这是一封来自 AETHER HUB 的测试提醒邮件',
          dueDate: Storage.todayKey(),
          dueTime: formatHHMM(new Date()),
          priority: 'P1',
          note: '当你收到这封邮件，说明你的 Cloudflare + Resend 邮件提醒通道已经完全打通！'
        }).then(function () {
          showToast('测试邮件已发送至 ' + email + '，请查收', 'success');
        }).catch(function (err) {
          showToast(err.message, 'warn');
        }).finally(function () {
          dom.btnTestEmail.disabled = false;
        });
      });

      dom.btnReqNotify.addEventListener('click', function () {
        if (!Reminder) return;
        Reminder.requestNotificationPermission().then(function (perm) {
          if (perm === 'granted') showToast('浏览器系统通知权限已开启！', 'success');
          else if (perm === 'denied') showToast('通知权限被拒绝，请在浏览器站点设置中允许通知', 'warn');
          else showToast('当前浏览器不支持系统通知', 'warn');
        });
      });

      dom.btnSyncConnect.addEventListener('click', function () {
        var pass = (dom.cfgSyncPass.value || '').trim();
        if (!pass) { showToast('请输入同步口令', 'warn'); return; }
        Sync.pull(pass, 0).then(function (res) {
          if (res.empty) {
            return Sync.pushNow(store, pass).then(function () {
              refreshAutoSyncLoop();
              showToast('云端首次初始化成功，已开启每 1 分钟无损自动同步', 'success');
            });
          }
          applyCloudDataIfPresent(res, true);
          return Sync.pushNow(store, pass).then(function () {
            refreshAutoSyncLoop();
            showToast('已连接云端并完成双向无损合并（1 分钟自动同步中）', 'success');
          });
        }).catch(function (err) {
          showToast(err.message, 'warn');
        });
      });

      dom.btnSyncPull.addEventListener('click', function () {
        var pass = (dom.cfgSyncPass.value || Sync.loadConfig().passphrase || '').trim();
        if (!pass) { showToast('请先输入同步口令', 'warn'); return; }
        Sync.pull(pass, 0).then(function (res) {
          if (res.empty) { showToast('云端暂无历史数据'); return; }
          applyCloudDataIfPresent(res, false);
        }).catch(function (err) { showToast(err.message, 'warn'); });
      });

      dom.btnSyncPush.addEventListener('click', function () {
        var pass = (dom.cfgSyncPass.value || Sync.loadConfig().passphrase || '').trim();
        if (!pass) { showToast('请先输入同步口令', 'warn'); return; }
        store.updatedAt = Date.now();
        Storage.save(store);
        Sync.pushNow(store, pass).then(function () {
          showToast('已与云端无损合并并上传至 Cloudflare KV', 'success');
        }).catch(function (err) { showToast(err.message, 'warn'); });
      });

      dom.btnSyncDisconnect.addEventListener('click', function () {
        Sync.clearConfig();
        if (dom.cfgSyncPass) dom.cfgSyncPass.value = '';
        if (dom.syncDirtyBar) dom.syncDirtyBar.classList.add('hidden');
        showToast('已断开云端同步，切换回纯本地存储');
      });

      // Auto-pull & lossless merge on startup if already connected, then start 1-minute loop
      if (syncCfg.enabled && syncCfg.passphrase && Sync.isCloudCapable()) {
        Sync.pull(syncCfg.passphrase, 0).then(function (res) {
          applyCloudDataIfPresent(res, true);
          refreshAutoSyncLoop();
        }).catch(function () {
          refreshAutoSyncLoop();
        });
      }
    }

    dom.btnOpenSettings.addEventListener('click', function () {
      dom.cfgFocusMin.value = store.settings.focusMin;
      dom.cfgShortMin.value = store.settings.shortBreakMin;
      dom.cfgLongMin.value = store.settings.longBreakMin;
      dom.cfgAutoStartBreak.checked = Boolean(store.settings.autoStartBreak);
      dom.cfgSoundChime.checked = Boolean(store.settings.soundChime);
      if (dom.cfgAutoSync5s) dom.cfgAutoSync5s.checked = store.settings.autoSync5s !== false;
      if (dom.cfgNotifyEmail) dom.cfgNotifyEmail.value = store.settings.notifyEmail || '';
      dom.settingsDialog.showModal();
    });
    dom.btnCloseSettings.addEventListener('click', function () { dom.settingsDialog.close(); });
    dom.settingsDialog.addEventListener('click', function (e) { if (e.target === dom.settingsDialog) dom.settingsDialog.close(); });
    dom.btnSaveSettings.addEventListener('click', function () {
      store.settings.focusMin = Math.max(1, Math.min(120, Number(dom.cfgFocusMin.value) || 25));
      store.settings.shortBreakMin = Math.max(1, Math.min(30, Number(dom.cfgShortMin.value) || 5));
      store.settings.longBreakMin = Math.max(1, Math.min(60, Number(dom.cfgLongMin.value) || 15));
      store.settings.autoStartBreak = dom.cfgAutoStartBreak.checked;
      store.settings.soundChime = dom.cfgSoundChime.checked;
      persist();
      if (!timer.running) { timer.totalSec = getModeDurationSec(timer.mode); timer.remainingSec = timer.totalSec; renderTimer(); }
      dom.settingsDialog.close(); showToast('计时参数已更新', 'success');
    });
    dom.btnTestChime.addEventListener('click', function () { AudioEngine.playChime('focusDone'); });
    dom.btnExportJson.addEventListener('click', function () {
      downloadFile('aether-backup-' + Storage.todayKey() + '.json', Storage.exportJSON(store), 'application/json;charset=utf-8');
      showToast('已导出全量 JSON 备份', 'success');
    });
    dom.inputImportJson.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          store = Storage.parseImportJSON(String(reader.result)); persist();
          applyTheme(store.settings.theme); selectedDate = Storage.todayKey(); resetTimer();
          loadHistoryForDate(selectedDate, false); renderAll(); dom.settingsDialog.close();
          showToast('JSON 备份已恢复', 'success');
        } catch (err) { showToast('导入失败：' + err.message, 'warn'); }
        e.target.value = '';
      };
      reader.readAsText(file);
    });
    dom.btnLoadDemo.addEventListener('click', function () {
      store = Storage.createDemoStore(store.settings.theme); persist();
      selectedDate = Storage.todayKey();
      selectedEventId = store.worldEvents[0] ? store.worldEvents[0].id : null;
      resetTimer(); loadHistoryForDate(selectedDate, false); renderAll(); dom.settingsDialog.close();
      showToast('已重置为完整演示数据');
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', function (e) {
      var tag = document.activeElement && document.activeElement.tagName;
      var isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      var anyModalOpen = dom.settingsDialog.open || dom.addEventDialog.open || dom.addNewsDialog.open || (dom.newsDetailDialog && dom.newsDetailDialog.open) || dom.addFoodDialog.open || dom.todoModal.open || dom.remAlertDialog.open || (dom.addHabitDialog && dom.addHabitDialog.open) || (dom.addCdDialog && dom.addCdDialog.open) || (dom.incEntryDialog && dom.incEntryDialog.open) || (dom.incMgrDialog && dom.incMgrDialog.open) || (dom.workBellDialog && dom.workBellDialog.open);
      if (e.key === 'Escape') {
        if (weatherOpen) { closeWeatherPopover(); return; }
        if (!dom.hudOverlay.classList.contains('hidden')) { dom.hudOverlay.classList.add('hidden'); return; }
        if (!anyModalOpen && activeView !== 'cover') {
          switchView('cover');
        }
        return;
      }
      if (isTyping || anyModalOpen) return;
      if (e.code === 'Space') { e.preventDefault(); toggleTimer(); }
      else if (e.key === 'f' || e.key === 'F') { e.preventDefault(); dom.hudOverlay.classList.toggle('hidden'); }
      else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); resetTimer(); }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); switchView('workspace'); dom.todoInput.focus(); }
      else if (e.key === '0') switchView('cover');
      else if (e.key === '1') switchView('workspace');
      else if (e.key === '2') switchView('world');
      else if (e.key === '3') switchView('news');
      else if (e.key === '4') switchView('almanac');
      else if (e.key === '5') switchView('food');
      else if (e.key === '6') switchView('rates');
      else if (e.key === '7') switchView('weather');
    });
  }

  function registerPWA() {
    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }

  function maybeAutoRefreshNewsFeeds() {
    var now = Date.now();
    var ttl = 10 * 60 * 1000; // 10 minutes
    var lastCn = 0;
    var lastGl = 0;
    try {
      lastCn = Number(localStorage.getItem('aether_cn_news_last_ts')) || 0;
      lastGl = Number(localStorage.getItem('aether_global_news_last_ts')) || 0;
    } catch (e) {}
    var hasLiveCn = (store.news || []).some(function (n) { return n && n.isLive && /^cn_/.test(String(n.id || '')); });
    var hasLiveGl = (store.worldEvents || []).some(function (ev) { return ev && ev.isLive && /^gn_/.test(String(ev.id || '')); });
    if (!hasLiveCn || (now - lastCn > ttl)) {
      refreshDomesticNews(false);
    }
    if (!hasLiveGl || (now - lastGl > ttl)) {
      refreshGlobalNews(false);
    }
  }

  function initWebUpdateModal() {
    var btn = $('btn-web-check-update');
    var dlg = $('app-update-dialog');
    var btnClose = $('btn-close-app-update');
    var statusEl = $('app-update-status');
    var notesEl = $('app-update-notes');
    var titleEl = $('app-update-title');
    var btnApk = $('btn-update-dl-apk');
    var btnIpa = $('btn-update-dl-ipa');
    var btnGh = $('btn-update-open-gh');
    if (!btn || !dlg) return;

    function closeDlg() { if (dlg.open) dlg.close(); }
    if (btnClose) btnClose.addEventListener('click', closeDlg);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDlg(); });

    function renderRelease(data) {
      var tag = data.tag || '最新版本';
      if (titleEl) titleEl.textContent = '发现 CJA 最新版本 ' + tag;
      if (statusEl) statusEl.textContent = '已从 ' + (data.source || 'GitHub Releases') + ' 获取到最新版本 ' + tag + '（点击下方直接下载安装包）';
      var cleanNotes = String(data.notes || '').replace(/^#+\s*/gm, '').replace(/\*\*/g, '').trim();
      if (notesEl) notesEl.textContent = cleanNotes || '包含最新功能优化与问题修复，请下载对应平台安装包更新。';
      if (btnGh && data.releaseUrl) btnGh.href = data.releaseUrl;
      if (btnApk) {
        if (data.apkUrl) {
          btnApk.href = data.apkUrl;
          btnApk.textContent = '⬇️ 从 GitHub 下载 Android APK' + (data.apkSize ? (' (' + (data.apkSize / 1048576).toFixed(1) + ' MB)') : '');
          btnApk.classList.remove('hidden');
        } else btnApk.classList.add('hidden');
      }
      if (btnIpa) {
        if (data.ipaUrl) {
          btnIpa.href = data.ipaUrl;
          btnIpa.textContent = '⬇️ 从 GitHub 下载 iOS IPA' + (data.ipaSize ? (' (' + (data.ipaSize / 1048576).toFixed(1) + ' MB)') : '');
          btnIpa.classList.remove('hidden');
        } else btnIpa.classList.add('hidden');
      }
    }

    function fetchFromGitHub() {
      return fetch('https://api.github.com/repos/cjgcs/personapp/releases/latest', {
        headers: { 'Accept': 'application/vnd.github+json' },
        cache: 'no-store'
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        var assets = Array.isArray(j.assets) ? j.assets : [];
        var apk = assets.find(function (a) { return /\.apk$/i.test(a.name || ''); });
        var ipa = assets.find(function (a) { return /\.ipa$/i.test(a.name || ''); });
        return {
          source: 'GitHub 官方直连',
          tag: j.tag_name || '',
          notes: j.body || '',
          releaseUrl: j.html_url || 'https://github.com/cjgcs/personapp/releases/latest',
          apkUrl: apk ? apk.browser_download_url : '',
          apkSize: apk ? apk.size : 0,
          ipaUrl: ipa ? ipa.browser_download_url : '',
          ipaSize: ipa ? ipa.size : 0
        };
      });
    }

    function fetchFromProxy() {
      return fetch('/api/app-release', { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) {
        if (!j || !j.ok) throw new Error((j && j.error) || '代理返回异常');
        return {
          source: 'Cloudflare 加速通道',
          tag: j.tag || ('v' + j.version),
          notes: j.notes || '',
          releaseUrl: j.releaseUrl || 'https://github.com/cjgcs/personapp/releases/latest',
          apkUrl: (j.android && (j.android.directUrl || j.android.proxyUrl)) || '',
          apkSize: (j.android && j.android.size) || 0,
          ipaUrl: (j.ios && (j.ios.directUrl || j.ios.proxyUrl)) || '',
          ipaSize: (j.ios && j.ios.size) || 0
        };
      });
    }

    btn.addEventListener('click', function () {
      if (window.AetherAndroid && typeof window.AetherAndroid.checkAppUpdate === 'function') {
        window.AetherAndroid.checkAppUpdate();
        return;
      }
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.aetherBridge) {
        window.webkit.messageHandlers.aetherBridge.postMessage({ action: 'checkAppUpdate' });
        return;
      }
      if (titleEl) titleEl.textContent = '正在检查 GitHub 更新...';
      if (statusEl) statusEl.textContent = '正在直连 GitHub Releases 检测最新版本...';
      if (notesEl) notesEl.textContent = '请稍候...';
      if (btnApk) btnApk.classList.add('hidden');
      if (btnIpa) btnIpa.classList.add('hidden');
      if (!dlg.open) dlg.showModal();

      fetchFromGitHub()
        .catch(function () { return fetchFromProxy(); })
        .then(renderRelease)
        .catch(function (err) {
          if (titleEl) titleEl.textContent = '检查更新失败';
          if (statusEl) statusEl.textContent = '未能获取 GitHub 最新版本：' + (err && err.message ? err.message : '网络异常');
          if (notesEl) notesEl.textContent = '你可以点击下方按钮直接打开 GitHub 发布页查看并下载安装包。';
        });
    });
  }

  function init() {
    cacheDom();
    applyTheme(store.settings.theme || 'light');
    initDials();
    initWorldStage();
    initFoodModule();
    bindEvents();
    initWebUpdateModal();
    startClock();
    initReminderModule();
    initRatesModule();
    initWeatherModule();
    initIncomeModule();
    loadHistoryForDate(selectedDate, false);
    switchView('cover');
    renderAll();
    maybeAutoRefreshNewsFeeds();
    registerPWA();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
