// Unit tests for AppSumo extraction + import planning.
// Run: node extension/tests/appsumo.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const code = readFileSync(new URL('../appsumo-extract.js', import.meta.url), 'utf8');
const sandbox = { self: {}, console };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const lib = sandbox.self.StackVaultAppSumo;
assert.ok(lib, 'StackVaultAppSumo exported');

// __NEXT_DATA__-style fixture
const nextData = {
  props: {
    pageProps: {
      purchases: [
        { product: { name: 'Writesonic', slug: 'writesonic' }, price_paid: 79, purchased_at: '2025-03-04T10:00:00Z' },
        { name: 'Notion Templates Pack', slug: 'notion-templates', purchase_price: '$49.00', purchase_date: '2025-05-01' },
        { name: 'AppSumo', slug: 'appsumo' },
        { name: 'No Slug Tool' },
      ],
    },
  },
};
const fromJson = lib.extractFromNextData(nextData);
assert.equal(fromJson.length, 2);
assert.equal(fromJson[0].name, 'Writesonic');
assert.equal(fromJson[0].url, 'https://appsumo.com/products/writesonic/');
assert.equal(fromJson[0].price, 79);
assert.equal(fromJson[0].purchaseDate, '2025-03-04');
assert.equal(fromJson[1].price, 49);

// DOM anchors fixture
const anchors = [
  { href: 'https://appsumo.com/products/writesonic/', text: 'Writesonic' },
  { href: 'https://appsumo.com/products/seo-tool-pro/', text: 'View deal' },
  { href: 'https://appsumo.com/account/products/', text: 'My products' },
  { href: 'https://appsumo.com/products/writesonic/', text: 'Writesonic' },
];
const fromDom = lib.extractFromAnchors(anchors);
assert.equal(fromDom.length, 2);
assert.equal(fromDom[1].name, 'Seo Tool Pro'); // slug fallback, no invented price/date
assert.equal(fromDom[1].price, null);
assert.equal(fromDom[1].purchaseDate, null);

// Merge prefers JSON price/date
const merged = lib.mergeProducts(fromJson, fromDom);
assert.equal(merged.length, 3);
assert.equal(merged.find((p) => p.name === 'Writesonic').price, 79);

// Dedupe + plan limit
const existing = [
  { name: 'writesonic ', platform: 'AppSumo' },
  { name: 'Canva', platform: 'Other' },
  { name: 'A', platform: 'AppSumo' },
  { name: 'B', platform: 'AppSumo' },
];
const plan = lib.planImport(existing, merged, 5);
assert.equal(plan.skippedDuplicates, 1); // Writesonic already owned
assert.equal(plan.toImport.length, 1); // 4 existing + 1 = 5 limit
assert.equal(plan.skippedOverLimit, 1);

// Unlimited plan imports all non-duplicates
const planPro = lib.planImport(existing, merged, Infinity);
assert.equal(planPro.toImport.length, 2);
assert.equal(planPro.skippedOverLimit, 0);

// Profile limits
assert.equal(lib.limitForProfile(null), 5);
assert.equal(lib.limitForProfile({ tier: 'starter' }), 25);
assert.equal(lib.limitForProfile({ tier: 'pro' }), Infinity);
assert.equal(
  lib.limitForProfile({ tier: null, trial_ends_at: new Date(Date.now() + 86400000).toISOString() }),
  Infinity
);
assert.equal(
  lib.limitForProfile({ tier: null, trial_ends_at: new Date(Date.now() - 86400000).toISOString() }),
  5
);

console.log('appsumo.test.mjs: all assertions passed');
