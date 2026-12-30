# Chrome Web Store listing pack — StackVault Guardian

Everything needed to submit, except the steps only Zulaiha can do (bottom).

## Name
StackVault Guardian

## Short description (132 chars max)
Import AppSumo purchases into StackVault, get duplicate-buy warnings on deal sites, and auto-track tool usage.

## Long description
StackVault Guardian connects your browser to your StackVault lifetime-deal vault.

**Import from AppSumo in one click**
Open your AppSumo account → Products page and click "Import to StackVault".
Your purchased products are added to your vault, duplicates are skipped, and
your plan tool limit is respected. Nothing is read or sent until you click.

**Duplicate-buy warnings**
Browsing AppSumo, Dealify, StackSocial, DealMirror, or DealFuel? Guardian
checks the deal's category against tools already in your vault and warns you
before you buy a duplicate.

**Optional usage tracking**
If you enable it in the popup, Guardian matches tab domains against tool
URLs in your vault and syncs usage time to your StackVault dashboard, so
your Stack Score and ROI numbers stay honest. Off by default.

Requires a StackVault account (free plan available at
https://stackvault.pages.dev). Extension connection token is a Pro plan
feature. Your data goes only to your own StackVault account — see
https://stackvault.pages.dev/privacy

## Category
Productivity

## Permission justifications (for the review form)
- `storage` — store the connection token, owned-tools cache, and last import result on-device.
- `tabs` — detect which tool website is active for optional usage tracking and duplicate checks.
- `alarms` — periodic usage sync and tool-list refresh.
- `notifications` — reserved for refund-deadline alerts.
- `idle` — pause usage tracking when the user is away.
- Host permissions (appsumo/dealify/stacksocial/dealmirror/dealfuel) — inject the duplicate-warning and, on AppSumo account pages, the user-clicked import button.
- Host permission `*.supabase.co` — sync with the user's own StackVault account database.
- Host permission `stackvault.pages.dev` — link back to the StackVault app.
- Optional host permission `<all_urls>` — ONLY requested when the user clicks "Enable usage tracking" in the popup, so the extension can match tab domains against tool URLs in their vault. Tracking does not run without it.

## Privacy disclosures (data use form)
- Collects: authentication information (connection token, stored on-device),
  and user-provided content the user explicitly imports (AppSumo product
  names/URLs) sent to the user's own StackVault account.
- Website content is read on AppSumo account pages only after the user
  clicks Import, and on deal sites only to read the deal category/name for
  the duplicate warning.
- No data sold, no advertising use, no general browsing-history collection.
- Privacy policy URL: https://stackvault.pages.dev/privacy

## Screenshots checklist (1280×800 or 640×400, at least 1, ideally 3–5)
- [ ] AppSumo account Products page with "Import to StackVault" button + result message
- [ ] Duplicate warning popup on a deal page
- [ ] Guardian popup connected view (tools tracked, AppSumo import section)
- [ ] StackVault dashboard/library showing imported tools
- [ ] Promo tile 440×280 (optional but recommended)

## Submission ZIP
First run `node scripts/materialize-extension-icons.mjs` to write the PNG
icons (kept base64 in git). Then zip the contents of this `extension/`
folder (manifest.json at ZIP root), excluding `tests/`, `*.b64`, and this file. Version in manifest.json: 2.1.0 — bump it
for every resubmission.

## Steps only Zulaiha can do
1. Create a Chrome Web Store developer account (one-time $5 fee) at
   https://chrome.google.com/webstore/devconsole — use the Google account
   you want as publisher.
2. Upload the ZIP, paste the listing text above, add screenshots.
3. Fill the privacy/data-use form using the disclosures above and set the
   privacy policy URL.
4. Submit for review (typically a few days; host-permission extensions can
   take longer). Reply to any reviewer questions — permission justifications
   above cover the usual ones.
5. After approval, update the StackVault Extension page with the store link.
