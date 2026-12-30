# StackVault Guardian — Chrome Extension

Import your AppSumo purchases into StackVault, get duplicate-buy warnings on
deal sites, and (optionally) auto-track usage of tools in your vault.

## AppSumo import
1. Connect the extension: StackVault → Extension → Generate Connection Token
   (Pro plan), paste it into the Guardian popup.
2. Open your AppSumo account → Products page.
3. Click **"Import to StackVault"** on that page. Nothing is read or sent
   until you click it. Duplicates already in your vault are skipped and your
   plan tool limit is respected; the result is shown on the page and popup.

## Usage tracking (optional)
Click **"Enable usage tracking"** in the popup to grant host access. Guardian
then matches tab domains against tool URLs in your vault and syncs usage
time to your StackVault account. Without this permission, tracking is off.

## Manual install (until Web Store listing is live)
1. Download & extract the ZIP from StackVault → Extension.
2. Go to `chrome://extensions/`, enable **Developer Mode**.
3. **Load unpacked** → select the extracted folder.
4. Connect with a token as above.

## Privacy
- AppSumo products are read only when you click Import, and sent only to
  your own StackVault account.
- Usage tracking only matches domains of tools already in your vault.
- Connection token is stored in chrome.storage on your device.
- No data is sold. See https://stackvault.pages.dev/privacy
