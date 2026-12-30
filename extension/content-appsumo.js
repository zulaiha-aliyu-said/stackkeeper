// StackVault Guardian — AppSumo import button.
// Runs on AppSumo account pages only. Nothing is read or sent until the
// user explicitly clicks "Import to StackVault".
(function () {
  'use strict';

  if (!/\/account(\/|$)/.test(location.pathname)) return;
  if (document.getElementById('stackvault-appsumo-import')) return;

  var btn = document.createElement('button');
  btn.id = 'stackvault-appsumo-import';
  btn.type = 'button';
  btn.textContent = '⬇ Import to StackVault';
  btn.style.cssText = [
    'position:fixed', 'bottom:20px', 'right:20px', 'z-index:999999',
    'background:#8b5cf6', 'color:#fff', 'border:none', 'border-radius:10px',
    'padding:12px 18px', 'font-size:14px', 'font-weight:600', 'cursor:pointer',
    'box-shadow:0 10px 30px rgba(0,0,0,.35)',
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
  ].join(';');

  var status = document.createElement('div');
  status.id = 'stackvault-appsumo-status';
  status.style.cssText = [
    'position:fixed', 'bottom:72px', 'right:20px', 'z-index:999999',
    'max-width:340px', 'background:#1a1a2e', 'color:#fff', 'border:1px solid #8b5cf6',
    'border-radius:10px', 'padding:12px 14px', 'font-size:13px', 'line-height:1.5',
    'display:none', 'box-shadow:0 10px 30px rgba(0,0,0,.35)',
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
  ].join(';');

  function showStatus(text) {
    status.textContent = text;
    status.style.display = 'block';
  }

  function collectProducts() {
    var lib = self.StackVaultAppSumo;
    var fromJson = [];
    var nextDataEl = document.getElementById('__NEXT_DATA__');
    if (nextDataEl) {
      try {
        fromJson = lib.extractFromNextData(JSON.parse(nextDataEl.textContent));
      } catch (e) { /* fall through to DOM extraction */ }
    }
    var anchors = Array.prototype.slice
      .call(document.querySelectorAll('a[href*="/products/"]'))
      .map(function (a) {
        return { href: a.href, text: (a.textContent || '').trim() };
      });
    var fromDom = lib.extractFromAnchors(anchors);
    return lib.mergeProducts(fromJson, fromDom);
  }

  btn.addEventListener('click', function () {
    var products = collectProducts();
    if (!products.length) {
      showStatus('StackVault: no purchased products found on this page. Open your AppSumo account → Products page, wait for it to load, then click Import again.');
      return;
    }
    btn.disabled = true;
    btn.textContent = 'Importing ' + products.length + ' products…';
    chrome.runtime.sendMessage(
      { type: 'IMPORT_APPSUMO', products: products },
      function (response) {
        btn.disabled = false;
        btn.textContent = '⬇ Import to StackVault';
        if (chrome.runtime.lastError || !response) {
          showStatus('StackVault: could not reach the extension. Reload this page and try again.');
          return;
        }
        showStatus('StackVault: ' + response.message);
      }
    );
  });

  document.body.appendChild(status);
  document.body.appendChild(btn);
})();
