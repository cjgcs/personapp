/* ==========================================================================
   AETHER HUB // Real-Time Fiat & Crypto -> CNY Rates Engine
   - Fetches from Cloudflare Edge /api/rates (30s auto-refresh, China mobile friendly)
   - Direct keyless fallback when opened locally, plus offline baseline reference rates
   ========================================================================== */

(function () {
  'use strict';

  window.Aether = window.Aether || {};

  // 10 Common Fiat Currencies + 7 Major Cryptocurrencies
  var ASSETS = [
    // Fiat (unit = standard Chinese FX quote unit, e.g., 100 JPY / 1000 KRW)
    { code: 'USD',  name: '美元',     en: 'US Dollar',        type: 'fiat',   symbol: '$',   badge: 'US', unit: 1,    decimals: 4, defaultRate: 7.2480 },
    { code: 'HKD',  name: '港币',     en: 'HK Dollar',        type: 'fiat',   symbol: 'HK$', badge: 'HK', unit: 1,    decimals: 4, defaultRate: 0.9315 },
    { code: 'EUR',  name: '欧元',     en: 'Euro',             type: 'fiat',   symbol: '€',   badge: 'EU', unit: 1,    decimals: 4, defaultRate: 7.6420 },
    { code: 'GBP',  name: '英镑',     en: 'British Pound',    type: 'fiat',   symbol: '£',   badge: 'UK', unit: 1,    decimals: 4, defaultRate: 9.1850 },
    { code: 'JPY',  name: '日元',     en: 'Japanese Yen',     type: 'fiat',   symbol: '¥',   badge: 'JP', unit: 100,  decimals: 4, defaultRate: 0.0478 },
    { code: 'KRW',  name: '韩元',     en: 'Korean Won',       type: 'fiat',   symbol: '₩',   badge: 'KR', unit: 1000, decimals: 4, defaultRate: 0.0052 },
    { code: 'SGD',  name: '新加坡元', en: 'Singapore Dollar', type: 'fiat',   symbol: 'S$',  badge: 'SG', unit: 1,    decimals: 4, defaultRate: 5.4050 },
    { code: 'AUD',  name: '澳元',     en: 'Australian Dollar',type: 'fiat',   symbol: 'A$',  badge: 'AU', unit: 1,    decimals: 4, defaultRate: 4.7120 },
    { code: 'CAD',  name: '加元',     en: 'Canadian Dollar',  type: 'fiat',   symbol: 'C$',  badge: 'CA', unit: 1,    decimals: 4, defaultRate: 5.1680 },
    { code: 'CHF',  name: '瑞士法郎', en: 'Swiss Franc',      type: 'fiat',   symbol: 'Fr',  badge: 'CH', unit: 1,    decimals: 4, defaultRate: 8.2150 },

    // Crypto
    { code: 'BTC',  name: '比特币',   en: 'Bitcoin',          type: 'crypto', symbol: '₿',   badge: 'BTC',  unit: 1, decimals: 0, defaultRate: 685000, defaultUsd: 94500, defaultChg: 1.85 },
    { code: 'USDT', name: '泰达币',   en: 'Tether USD',       type: 'crypto', symbol: '₮',   badge: 'USDT', unit: 1, decimals: 4, defaultRate: 7.2510, defaultUsd: 1.0002, defaultChg: 0.01 },
    { code: 'ETH',  name: '以太坊',   en: 'Ethereum',         type: 'crypto', symbol: 'Ξ',   badge: 'ETH',  unit: 1, decimals: 2, defaultRate: 24200,  defaultUsd: 3340,  defaultChg: 2.15 },
    { code: 'SOL',  name: '索拉纳',   en: 'Solana',           type: 'crypto', symbol: '◎',   badge: 'SOL',  unit: 1, decimals: 2, defaultRate: 1620,   defaultUsd: 223.5, defaultChg: 3.40 },
    { code: 'BNB',  name: '币安币',   en: 'BNB',              type: 'crypto', symbol: '◆',   badge: 'BNB',  unit: 1, decimals: 2, defaultRate: 4680,   defaultUsd: 645,   defaultChg: 0.92 },
    { code: 'XRP',  name: '瑞波币',   en: 'XRP',              type: 'crypto', symbol: '✕',   badge: 'XRP',  unit: 1, decimals: 4, defaultRate: 10.85,  defaultUsd: 1.49,  defaultChg: -1.12 },
    { code: 'DOGE', name: '狗狗币',   en: 'Dogecoin',         type: 'crypto', symbol: 'Ð',   badge: 'DOGE', unit: 1, decimals: 4, defaultRate: 2.86,   defaultUsd: 0.395, defaultChg: -0.65 }
  ];

  var DEFAULT_PINNED = ['USD', 'HKD', 'EUR', 'GBP', 'JPY', 'BTC', 'USDT'];

  var LIVE_CACHE_KEY = 'aether_rates_cache_v1';
  var state = {
    live: false,
    loading: false,
    updatedAt: 0,
    sources: { fiat: 'reference', crypto: 'reference' },
    rates: {} // code -> { cny, usd, change24h }
  };

  function seedDefaultRates() {
    ASSETS.forEach(function (a) {
      state.rates[a.code] = {
        cny: a.defaultRate,
        usd: a.defaultUsd || (a.code === 'USD' ? 1 : a.defaultRate / 7.248),
        change24h: typeof a.defaultChg === 'number' ? a.defaultChg : null
      };
    });
    // Hydrate from last cached live response if available
    try {
      var raw = localStorage.getItem(LIVE_CACHE_KEY);
      if (raw) {
        var cached = JSON.parse(raw);
        if (cached && cached.rates) {
          Object.keys(cached.rates).forEach(function (k) {
            if (state.rates[k] && cached.rates[k] && Number(cached.rates[k].cny) > 0) {
              var assetMeta = getAsset(k);
              state.rates[k] = {
                cny: Number(cached.rates[k].cny),
                usd: Number(cached.rates[k].usd) || state.rates[k].usd,
                change24h: assetMeta.type === 'fiat' ? null : (typeof cached.rates[k].change24h === 'number' ? cached.rates[k].change24h : null)
              };
            }
          });
          state.updatedAt = Number(cached.updatedAt) || 0;
          state.sources = cached.sources || state.sources;
        }
      }
    } catch (e) {}
  }

  function saveLiveCache() {
    try {
      localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify({
        updatedAt: state.updatedAt,
        sources: state.sources,
        rates: state.rates
      }));
    } catch (e) {}
  }

  function applyPayload(data) {
    var updated = false;
    if (data && data.fiat) {
      Object.keys(data.fiat).forEach(function (code) {
        var val = Number(data.fiat[code]);
        if (state.rates[code] && val > 0) {
          state.rates[code].cny = val;
          if (data.fiat.USD > 0) state.rates[code].usd = val / data.fiat.USD;
          state.rates[code].change24h = null; // Fiat endpoint returns spot FX without 24h delta
          updated = true;
        }
      });
    }
    if (data && data.crypto) {
      Object.keys(data.crypto).forEach(function (code) {
        var item = data.crypto[code];
        if (state.rates[code] && item && Number(item.cny) > 0) {
          state.rates[code] = {
            cny: Number(item.cny),
            usd: Number(item.usd) || state.rates[code].usd,
            change24h: typeof item.change24h === 'number' ? item.change24h : 0
          };
          updated = true;
        }
      });
    }
    if (updated) {
      state.live = true;
      state.updatedAt = Number(data.updatedAt) || Date.now();
      state.sources = data.sources || state.sources;
      saveLiveCache();
    }
    return updated;
  }

  function fetchDirectFallback() {
    // Fallback when opened locally via file:// or local static preview without Cloudflare Functions
    var fiatP = fetch('https://open.er-api.com/v6/latest/CNY')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.rates) return null;
        var map = {};
        ASSETS.forEach(function (a) {
          if (a.type === 'fiat' && d.rates[a.code] > 0) map[a.code] = 1 / d.rates[a.code];
        });
        return map;
      }).catch(function () { return null; });

    var cryptoP = fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,tether,ethereum,solana,binancecoin,ripple,dogecoin&vs_currencies=cny,usd&include_24hr_change=true')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.bitcoin) return null;
        var ids = { BTC: 'bitcoin', USDT: 'tether', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin', XRP: 'ripple', DOGE: 'dogecoin' };
        var map = {};
        Object.keys(ids).forEach(function (code) {
          var row = d[ids[code]];
          if (row && row.cny) {
            map[code] = { cny: Number(row.cny), usd: Number(row.usd) || 0, change24h: Number(row.cny_24h_change) || 0 };
          }
        });
        return map;
      }).catch(function () { return null; });

    return Promise.all([fiatP, cryptoP]).then(function (res) {
      if (!res[0] && !res[1]) throw new Error('离线或行情源暂不可达');
      return {
        ok: true,
        updatedAt: Date.now(),
        sources: { fiat: res[0] ? 'open.er-api' : 'cached', crypto: res[1] ? 'coingecko' : 'cached' },
        fiat: res[0],
        crypto: res[1]
      };
    });
  }

  function refresh() {
    state.loading = true;
    var isHttp = window.location && (window.location.protocol === 'https:' || window.location.protocol === 'http:');

    var req = isHttp
      ? fetch('/api/rates', { headers: { 'Accept': 'application/json' } })
          .then(function (res) {
            if (!res.ok) throw new Error('EDGE_' + res.status);
            return res.json();
          })
          .then(function (json) {
            if (!json || !json.ok) throw new Error('EDGE_EMPTY');
            return json;
          })
          .catch(function () { return fetchDirectFallback(); })
      : fetchDirectFallback();

    return req.then(function (data) {
      applyPayload(data);
      state.loading = false;
      return getSnapshot();
    }).catch(function (err) {
      state.loading = false;
      throw err;
    });
  }

  function formatCnyPrice(asset, cnyVal) {
    var v = Number(cnyVal) || 0;
    var scaled = v * (asset.unit || 1);
    if (scaled >= 10000) {
      return scaled.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }
    if (scaled >= 100) {
      return scaled.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return scaled.toFixed(asset.decimals || 4);
  }

  function getAsset(code) {
    return ASSETS.find(function (a) { return a.code === code; }) || ASSETS[0];
  }

  function getSnapshot() {
    return {
      live: state.live,
      loading: state.loading,
      updatedAt: state.updatedAt,
      sources: state.sources,
      rates: state.rates
    };
  }

  seedDefaultRates();

  window.Aether.Rates = {
    ASSETS: ASSETS,
    DEFAULT_PINNED: DEFAULT_PINNED,
    getAsset: getAsset,
    getSnapshot: getSnapshot,
    refresh: refresh,
    formatCnyPrice: formatCnyPrice
  };
})();
