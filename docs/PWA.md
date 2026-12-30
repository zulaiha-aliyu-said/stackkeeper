# StackVault as an installable app (PWA)

StackVault is a Progressive Web App: users install it straight from the
browser — no app store, no store fees, updates ship with every web deploy.

## How users install

**Android (Chrome):** open https://stackvault.pages.dev — an
"Install StackVault" banner appears; tap **Install app**. (Or Chrome menu ⋮ →
**Install app / Add to Home screen**.) It lands on the home screen with the
StackVault icon and opens full-screen like a native app.

**iPhone / iPad (Safari):** open https://stackvault.pages.dev in Safari —
the banner shows the steps: tap **Share**, then **Add to Home Screen**.
Apple does not allow websites to trigger the install directly, so this
manual step is the only route on iOS.

**Desktop (Chrome/Edge):** install icon in the address bar, or the banner.

## What works offline

The service worker (`public/sw.js`) caches only the app shell (HTML, hashed
JS/CSS, icons) so the app opens offline. It **never caches Supabase API or
auth responses** — account data always loads from the network, so offline
the shell opens but tool data needs a connection, and sign-out really signs
out.

## How it's built

- `public/manifest.webmanifest` — name, theme, icons, shortcuts.
- Icons are generated at build time from the Guardian icon design by
  `scripts/pwa-icons.mjs` (wired into `vite.config.ts`), so no binary icon
  files are committed. Generated PNGs land in `public/icons/` (gitignored).
- `src/components/InstallAppBanner.tsx` — install banner (native prompt on
  Chrome, Add-to-Home-Screen steps on iOS Safari, 14-day dismiss).
- `src/lib/pwa.ts` — service worker registration (production only).

## Native store apps later (not built)

If store presence is wanted later, the same codebase can be wrapped with
Capacitor for Android/iOS. Costs at that point: Google Play developer
account **$25 one-time**, Apple Developer Program **$99/year**, plus store
review and (for iOS) a Mac or cloud Mac build. Nothing native is included
now, by choice — the PWA covers home-screen install on both platforms free.
