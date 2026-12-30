// StackVault Guardian — AppSumo extraction + import planning (pure logic).
// Loaded before content-appsumo.js and via importScripts in background.js.
// Also unit-tested by extension/tests/appsumo.test.mjs.
(function (global) {
  'use strict';

  var SKIP_NAMES = [
    'appsumo', 'products', 'account', 'my products', 'redeem', 'view deal',
    'view product', 'activate', 'learn more', 'details', 'support',
    'download', 'invoice', 'refund', 'upgrade', 'plus', 'originals',
  ];

  function normalizeName(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function cleanName(name) {
    return String(name || '').replace(/\s+/g, ' ').trim();
  }

  function isUsableName(name) {
    var n = normalizeName(name);
    if (n.length < 2 || n.length > 120) return false;
    if (SKIP_NAMES.indexOf(n) !== -1) return false;
    if (/^\d+$/.test(n)) return false;
    return true;
  }

  function productUrlFromSlug(slug) {
    if (!slug) return null;
    var s = String(slug).trim();
    if (/^https?:\/\//i.test(s)) return s;
    s = s.replace(/^\/?(products\/)?/, '').replace(/\/$/, '');
    if (!/^[a-z0-9][a-z0-9-]*$/i.test(s)) return null;
    return 'https://appsumo.com/products/' + s + '/';
  }

  function slugFromUrl(url) {
    var m = String(url || '').match(/\/products\/([a-z0-9-]+)/i);
    return m ? m[1].toLowerCase() : null;
  }

  function parsePrice(value) {
    if (typeof value === 'number' && isFinite(value) && value >= 0) return value;
    if (typeof value === 'string') {
      var m = value.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
      if (m) return parseFloat(m[1]);
    }
    return null;
  }

  function parseDate(value) {
    if (!value) return null;
    var d = new Date(value);
    if (isNaN(d.getTime())) return null;
    return d.toISOString().slice(0, 10);
  }

  // Walk __NEXT_DATA__-style JSON looking for product-like objects.
  // Only fields actually present are used; nothing is invented.
  function extractFromNextData(data) {
    var found = [];
    var seen = new Set();

    function consider(obj) {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
      var name = cleanName(obj.name || obj.title || obj.product_name || obj.productName);
      var slug = obj.slug || obj.product_slug || obj.productSlug;
      var url = productUrlFromSlug(obj.url || obj.product_url || obj.productUrl || slug);
      if (!isUsableName(name) || !url) return;
      var key = normalizeName(name);
      if (seen.has(key)) return;
      seen.add(key);
      found.push({
        name: name,
        url: url,
        price: parsePrice(
          obj.price_paid != null ? obj.price_paid :
          obj.purchase_price != null ? obj.purchase_price :
          obj.amount_paid != null ? obj.amount_paid : null
        ),
        purchaseDate: parseDate(
          obj.purchase_date || obj.purchased_at || obj.created_at || obj.order_date || null
        ),
      });
    }

    function walk(node, depth) {
      if (!node || typeof node !== 'object' || depth > 12) return;
      if (Array.isArray(node)) {
        node.forEach(function (item) { walk(item, depth + 1); });
        return;
      }
      consider(node);
      // Nested product object, e.g. { product: { name, slug }, ... }
      if (node.product && typeof node.product === 'object') {
        var merged = Object.assign({}, node.product);
        if (merged.price_paid == null) merged.price_paid = node.price_paid;
        if (!merged.purchase_date) merged.purchase_date = node.purchase_date || node.purchased_at || node.created_at;
        consider(merged);
      }
      Object.keys(node).forEach(function (k) { walk(node[k], depth + 1); });
    }

    walk(data, 0);
    return found;
  }

  // anchors: [{ href, text }] from the account/products page DOM.
  function extractFromAnchors(anchors) {
    var found = [];
    var seen = new Set();
    (anchors || []).forEach(function (a) {
      if (!a || !a.href) return;
      var slug = slugFromUrl(a.href);
      if (!slug) return;
      var name = cleanName(a.text);
      if (!isUsableName(name)) {
        // Fall back to a title-cased slug only when link text is unusable
        // but the slug itself is a real product slug.
        name = slug.split('-').map(function (w) {
          return w.charAt(0).toUpperCase() + w.slice(1);
        }).join(' ');
      }
      var key = normalizeName(name);
      if (seen.has(key)) return;
      seen.add(key);
      found.push({
        name: name,
        url: 'https://appsumo.com/products/' + slug + '/',
        price: null,
        purchaseDate: null,
      });
    });
    return found;
  }

  function mergeProducts(primary, secondary) {
    var byKey = new Map();
    (secondary || []).concat(primary || []).forEach(function (p) {
      var key = normalizeName(p.name);
      var prev = byKey.get(key);
      byKey.set(key, {
        name: p.name,
        url: p.url || (prev && prev.url) || null,
        price: p.price != null ? p.price : prev ? prev.price : null,
        purchaseDate: p.purchaseDate || (prev && prev.purchaseDate) || null,
      });
    });
    return Array.from(byKey.values());
  }

  // Decide what to import: skip existing (normalized name + platform AppSumo,
  // or same name on any platform to avoid duplicate vault entries), then
  // respect the plan tool limit.
  function planImport(existingTools, products, maxTools) {
    var existingNames = new Set(
      (existingTools || []).map(function (t) { return normalizeName(t.name); })
    );
    var currentCount = (existingTools || []).length;
    var toImport = [];
    var skippedDuplicates = 0;
    var skippedOverLimit = 0;
    var seenInBatch = new Set();

    (products || []).forEach(function (p) {
      var key = normalizeName(p.name);
      if (!key || seenInBatch.has(key)) { skippedDuplicates++; return; }
      seenInBatch.add(key);
      if (existingNames.has(key)) { skippedDuplicates++; return; }
      if (isFinite(maxTools) && currentCount + toImport.length >= maxTools) {
        skippedOverLimit++;
        return;
      }
      toImport.push(p);
    });

    return {
      toImport: toImport,
      skippedDuplicates: skippedDuplicates,
      skippedOverLimit: skippedOverLimit,
      currentCount: currentCount,
    };
  }

  var PLAN_LIMITS = { free: 5, starter: 25, pro: Infinity, agency: Infinity };

  function limitForProfile(profile) {
    if (!profile) return PLAN_LIMITS.free;
    if (profile.tier && PLAN_LIMITS[profile.tier] != null) return PLAN_LIMITS[profile.tier];
    if (profile.trial_ends_at && new Date(profile.trial_ends_at).getTime() > Date.now()) {
      return PLAN_LIMITS.pro;
    }
    return PLAN_LIMITS.free;
  }

  global.StackVaultAppSumo = {
    normalizeName: normalizeName,
    extractFromNextData: extractFromNextData,
    extractFromAnchors: extractFromAnchors,
    mergeProducts: mergeProducts,
    planImport: planImport,
    limitForProfile: limitForProfile,
    PLAN_LIMITS: PLAN_LIMITS,
  };
})(typeof self !== 'undefined' ? self : globalThis);
