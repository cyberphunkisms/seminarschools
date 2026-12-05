/*
 * Leizu payment catalogue — one public source of truth for every browser path.
 *
 * Payment Links are intentionally public checkout URLs. The server validates the
 * Stripe Checkout Session and routes to Cal.com using server-only identifiers.
 */
(function(root, factory){
  var config = factory();
  if(typeof module !== 'undefined' && module.exports) module.exports = config;
  if(root) root.LEIZU_PAYMENT_CONFIG = config;
})(typeof window !== 'undefined' ? window : globalThis, function(){
  var products = {
    starter_block: {
      paymentLink: 'https://buy.stripe.com/eVq5kDcZt5kW2KB6iS6oo07',
      label: "Starter Block · $480 CAD once",
      labels: {"fr": "Forfait de départ · 480 $ CA en un paiement", "zh-hant": "起步方案 · 一次付清 480 加元", "zh-hans": "起步方案 · 一次付清 480 加元", "fa": "بستهٔ آغاز · یک پرداخت ۴۸۰ دلار کانادا"},
      purpose: 'starter'
    },
    term: {
      paymentLink: 'https://buy.stripe.com/fZudR99NhaFg1Gx9v46oo0f',
      label: "Term · $200 now, then $100 per month",
      labels: {"fr": "Forfait trimestriel · 200 $ au départ, puis 100 $ par mois", "zh-hant": "學期方案 · 首次 200 加元，之後每月 100 加元", "zh-hans": "学期方案 · 首次 200 加元，之后每月 100 加元", "fa": "طرح ترمی · ابتدا ۲۰۰ دلار، سپس ماهی ۱۰۰ دلار"},
      purpose: 'term'
    },
    forest_year_upfront: {
      paymentLink: 'https://buy.stripe.com/bJe28r6B528K84Vaz86oo0d',
      label: "Forest Year · $8,400 per year",
      labels: {"fr": "Année Forêt · 8 400 $ par an", "zh-hant": "森林學年 · 每年 8,400 加元", "zh-hans": "森林学年 · 每年 8,400 加元", "fa": "سال جنگل · سالی ۸٬۴۰۰ دلار"},
      purpose: 'forest'
    },
    forest_year_two: {
      paymentLink: 'https://buy.stripe.com/00w28r7F96p0bh79v46oo0b',
      label: "Forest Year · $4,700 every six months",
      labels: {"fr": "Année Forêt · 4 700 $ tous les six mois", "zh-hant": "森林學年 · 每六個月 4,700 加元", "zh-hans": "森林学年 · 每六个月 4,700 加元", "fa": "سال جنگل · هر شش ماه ۴٬۷۰۰ دلار"},
      purpose: 'forest'
    },
    forest_year_term: {
      paymentLink: 'https://buy.stripe.com/5kQ5kDe3x14G98ZbDc6oo0e',
      label: "Forest Year · $3,300 every three months",
      labels: {"fr": "Année Forêt · 3 300 $ tous les trois mois", "zh-hant": "森林學年 · 每三個月 3,300 加元", "zh-hans": "森林学年 · 每三个月 3,300 加元", "fa": "سال جنگل · هر سه ماه ۳٬۳۰۰ دلار"},
      purpose: 'forest'
    },
    forest_year_monthly: {
      paymentLink: 'https://buy.stripe.com/5kQdR97F93cObh76iS6oo09',
      label: "Forest Year · $900 per month",
      labels: {"fr": "Année Forêt · 900 $ par mois", "zh-hant": "森林學年 · 每月 900 加元", "zh-hans": "森林学年 · 每月 900 加元", "fa": "سال جنگل · ماهی ۹۰۰ دلار"},
      purpose: 'forest'
    }
  };

  return Object.freeze({
    products: Object.freeze(products),
    getProduct: function(key){ return products[key] || null; },
    getLabel: function(key, lang){
      var product = products[key];
      if(!product) return '';
      var locale = String(lang || 'en').toLowerCase();
      return product.labels[locale] || product.label;
    },
    isPaymentKey: function(key){ return Object.prototype.hasOwnProperty.call(products, key); }
  });
});
