// StackVault Guardian - Background Service Worker
// Auto-tracks tool usage by matching tool_url domains and syncs to Supabase.
// Also handles explicit, user-clicked AppSumo product import.

importScripts('appsumo-extract.js');

const SYNC_INTERVAL_MINUTES = 1;
const MIN_ACTIVE_SECONDS = 5;
const IDLE_THRESHOLD_SECONDS = 120; // 2 min idle = stop tracking

// State
let tools = []; // Array of {id, name, tool_url, category, ...} from Supabase
let supabaseUrl = '';
let supabaseKey = '';
let accessToken = '';
let activeToolId = null;
let activeStartTime = null;
let pendingUsage = new Map(); // toolId -> accumulated seconds
let isUserActive = true;

// ---- INIT ----
chrome.runtime.onInstalled.addListener(() => {
  console.log('[Guardian] Installed v2');
  chrome.alarms.create('syncUsage', { periodInMinutes: SYNC_INTERVAL_MINUTES });
  chrome.alarms.create('refreshTools', { periodInMinutes: 5 });
  loadConfig().then(() => fetchTools());
});

chrome.runtime.onStartup.addListener(() => {
  loadConfig().then(() => fetchTools());
});

// ---- CONFIG ----
async function loadConfig() {
  const result = await chrome.storage.sync.get(['supabaseUrl', 'supabaseKey', 'accessToken', 'refreshToken']);
  supabaseUrl = result.supabaseUrl || '';
  supabaseKey = result.supabaseKey || '';
  accessToken = result.accessToken || '';
  if (!supabaseUrl || !supabaseKey || !accessToken) {
    console.log('[Guardian] Not connected. Waiting for setup...');
  }
}

async function saveConfig(url, key, token, refreshToken) {
  supabaseUrl = url;
  supabaseKey = key;
  accessToken = token;
  await chrome.storage.sync.set({ supabaseUrl: url, supabaseKey: key, accessToken: token, refreshToken: refreshToken || '' });
}

// ---- FETCH TOOLS FROM SUPABASE ----
async function fetchTools() {
  if (!supabaseUrl || !supabaseKey || !accessToken) return;

  try {
    // First try to refresh the token
    await tryRefreshToken();

    const res = await fetch(supabaseUrl + '/rest/v1/tools?select=id,name,tool_url,category,times_used,last_used,usage_history,current_streak,longest_streak', {
      headers: {
        'apikey': supabaseKey,
        'Authorization': 'Bearer ' + accessToken,
        'Accept': 'application/json',
      }
    });

    if (res.status === 401) {
      console.log('[Guardian] Token expired, attempting refresh...');
      const refreshed = await tryRefreshToken();
      if (!refreshed) {
        console.log('[Guardian] Refresh failed. User needs to reconnect.');
        return;
      }
      return fetchTools(); // Retry
    }

    if (!res.ok) {
      console.error('[Guardian] Failed to fetch tools:', res.status);
      return;
    }

    tools = await res.json();
    // Also store for deal-site content script
    const ownedTools = tools.map(t => ({ id: t.id, name: t.name, category: t.category }));
    await chrome.storage.sync.set({ ownedTools });
    console.log('[Guardian] Loaded', tools.length, 'tools');
  } catch (err) {
    console.error('[Guardian] Fetch tools error:', err);
  }
}

async function tryRefreshToken() {
  const result = await chrome.storage.sync.get(['refreshToken']);
  if (!result.refreshToken || !supabaseUrl || !supabaseKey) return false;

  try {
    const res = await fetch(supabaseUrl + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: {
        'apikey': supabaseKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: result.refreshToken })
    });

    if (!res.ok) return false;

    const data = await res.json();
    accessToken = data.access_token;
    await chrome.storage.sync.set({
      accessToken: data.access_token,
      refreshToken: data.refresh_token
    });
    console.log('[Guardian] Token refreshed successfully');
    return true;
  } catch {
    return false;
  }
}

// ---- DOMAIN MATCHING ----
function extractDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

function findToolByUrl(tabUrl) {
  if (!tabUrl || !tools.length) return null;
  const tabDomain = extractDomain(tabUrl);
  if (!tabDomain) return null;

  for (const tool of tools) {
    if (!tool.tool_url) continue;
    const toolDomain = extractDomain(tool.tool_url);
    if (!toolDomain) continue;

    // Match: tab domain contains tool domain or vice versa
    // e.g. "app.figma.com" matches "figma.com"
    if (tabDomain === toolDomain || 
        tabDomain.endsWith('.' + toolDomain) || 
        toolDomain.endsWith('.' + tabDomain)) {
      return tool;
    }
  }
  return null;
}

// ---- TRACKING ----
function startTracking(tool) {
  if (activeToolId === tool.id) return; // Already tracking this tool

  // Stop tracking previous tool first
  stopTracking();

  activeToolId = tool.id;
  activeStartTime = Date.now();

  chrome.action.setBadgeText({ text: '●' });
  chrome.action.setBadgeBackgroundColor({ color: '#22c55e' });
  console.log('[Guardian] Tracking:', tool.name);
}

function stopTracking() {
  if (!activeToolId || !activeStartTime) return;

  const elapsed = Math.floor((Date.now() - activeStartTime) / 1000);
  if (elapsed >= MIN_ACTIVE_SECONDS) {
    const current = pendingUsage.get(activeToolId) || 0;
    pendingUsage.set(activeToolId, current + elapsed);
    console.log('[Guardian] Recorded', elapsed, 'seconds for', activeToolId);
  }

  activeToolId = null;
  activeStartTime = null;
  chrome.action.setBadgeText({ text: '' });
}

// Tab events
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    handleTabChange(tab.url);
  } catch {}
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url && tab.active) {
    handleTabChange(changeInfo.url);
  }
});

// Window focus
chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Browser lost focus - stop tracking
    stopTracking();
  } else {
    // Browser regained focus - check active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.url) handleTabChange(tabs[0].url);
    });
  }
});

// Idle detection
if (chrome.idle) {
  chrome.idle.setDetectionInterval(IDLE_THRESHOLD_SECONDS);
  chrome.idle.onStateChanged.addListener((state) => {
    if (state === 'idle' || state === 'locked') {
      isUserActive = false;
      stopTracking();
    } else {
      isUserActive = true;
      // Re-check current tab
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.url) handleTabChange(tabs[0].url);
      });
    }
  });
}

async function hasUsageTrackingPermission() {
  // Usage tracking needs to see tab URLs on tool websites. That host access
  // is an OPTIONAL permission the user grants from the popup; without it,
  // tracking stays off and only deal-site warnings + AppSumo import work.
  try {
    return await chrome.permissions.contains({ origins: ['<all_urls>'] });
  } catch {
    return false;
  }
}

async function handleTabChange(url) {
  if (!isUserActive) return;
  if (!(await hasUsageTrackingPermission())) {
    stopTracking();
    return;
  }

  const tool = findToolByUrl(url);
  if (tool) {
    startTracking(tool);
  } else {
    stopTracking();
  }
}

// ---- SYNC TO SUPABASE ----
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'syncUsage') {
    // Record current active session time before syncing
    if (activeToolId && activeStartTime) {
      const elapsed = Math.floor((Date.now() - activeStartTime) / 1000);
      if (elapsed >= MIN_ACTIVE_SECONDS) {
        const current = pendingUsage.get(activeToolId) || 0;
        pendingUsage.set(activeToolId, current + elapsed);
      }
      activeStartTime = Date.now(); // Reset start time
    }
    syncToSupabase();
  }
  if (alarm.name === 'refreshTools') {
    fetchTools();
  }
});

async function syncToSupabase() {
  if (pendingUsage.size === 0 || !supabaseUrl || !supabaseKey || !accessToken) return;

  const usageSnapshot = new Map(pendingUsage);
  pendingUsage.clear();

  for (const [toolId, seconds] of usageSnapshot) {
    try {
      // Get current tool data
      const getRes = await fetch(
        supabaseUrl + '/rest/v1/tools?id=eq.' + toolId + '&select=times_used,last_used,usage_history,current_streak,longest_streak',
        {
          headers: {
            'apikey': supabaseKey,
            'Authorization': 'Bearer ' + accessToken,
            'Accept': 'application/vnd.pgrst.object+json',
          }
        }
      );

      if (!getRes.ok) {
        console.error('[Guardian] Failed to get tool', toolId, getRes.status);
        // Put usage back for retry
        const existing = pendingUsage.get(toolId) || 0;
        pendingUsage.set(toolId, existing + seconds);
        continue;
      }

      const currentTool = await getRes.json();
      const now = new Date().toISOString();

      const usageEntry = {
        id: crypto.randomUUID(),
        timestamp: now,
        duration: seconds,
        source: 'extension'
      };

      const existingHistory = currentTool.usage_history || [];
      const newHistory = [...existingHistory, usageEntry];

      // Update tool
      const updateRes = await fetch(
        supabaseUrl + '/rest/v1/tools?id=eq.' + toolId,
        {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': 'Bearer ' + accessToken,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal',
          },
          body: JSON.stringify({
            last_used: now,
            times_used: (currentTool.times_used || 0) + 1,
            usage_history: newHistory,
            updated_at: now,
          })
        }
      );

      if (updateRes.ok) {
        console.log('[Guardian] Synced', seconds, 'seconds for tool', toolId);
        // Save sync log locally
        await saveSyncLog(toolId, seconds, now);
      } else {
        console.error('[Guardian] Sync failed for', toolId, updateRes.status);
        const existing = pendingUsage.get(toolId) || 0;
        pendingUsage.set(toolId, existing + seconds);
      }
    } catch (err) {
      console.error('[Guardian] Sync error:', err);
      const existing = pendingUsage.get(toolId) || 0;
      pendingUsage.set(toolId, existing + seconds);
    }
  }
}

async function saveSyncLog(toolId, seconds, timestamp) {
  const result = await chrome.storage.local.get(['syncLog']);
  const log = result.syncLog || [];
  log.push({ toolId, seconds, timestamp });
  // Keep last 100 entries
  const trimmed = log.slice(-100);
  await chrome.storage.local.set({ syncLog: trimmed });
}

// ---- MESSAGE HANDLING ----
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'CONNECT': {
      const { supabaseUrl: url, supabaseKey: key, accessToken: token, refreshToken } = message;
      saveConfig(url, key, token, refreshToken).then(() => {
        fetchTools().then(() => {
          sendResponse({ success: true, toolCount: tools.length });
        });
      });
      return true;
    }

    case 'DISCONNECT':
      chrome.storage.sync.clear();
      chrome.storage.local.clear();
      tools = [];
      stopTracking();
      sendResponse({ success: true });
      break;

    case 'GET_STATUS':
      sendResponse({
        connected: !!(supabaseUrl && accessToken),
        toolCount: tools.length,
        activeToolId,
        pendingSync: pendingUsage.size,
      });
      break;

    case 'GET_TOOLS':
      sendResponse({ tools });
      break;

    case 'GET_SYNC_LOG':
      chrome.storage.local.get(['syncLog'], (result) => {
        sendResponse({ log: result.syncLog || [] });
      });
      return true;

    case 'REFRESH_TOOLS':
      fetchTools().then(() => {
        sendResponse({ success: true, toolCount: tools.length });
      });
      return true;

    case 'CHECK_DUPLICATE':
      checkForDuplicate(message.category, message.productName).then(sendResponse);
      return true;

    case 'IMPORT_APPSUMO':
      importAppSumoProducts(message.products || []).then(sendResponse);
      return true;
  }
});

// ---- APPSUMO IMPORT ----
// Only ever runs after the user clicks "Import to StackVault" on their
// AppSumo account page. Products arrive from content-appsumo.js.
async function importAppSumoProducts(products) {
  await loadConfig();
  if (!supabaseUrl || !supabaseKey || !accessToken) {
    return {
      success: false, imported: 0, skippedDuplicates: 0, skippedOverLimit: 0,
      message: 'Extension is not connected. Open StackVault → Extension, generate a connection token (Pro plan), and paste it into the Guardian popup first.',
    };
  }

  try {
    await tryRefreshToken();
    const headers = {
      'apikey': supabaseKey,
      'Authorization': 'Bearer ' + accessToken,
      'Accept': 'application/json',
    };

    const userRes = await fetch(supabaseUrl + '/auth/v1/user', { headers });
    if (!userRes.ok) {
      return {
        success: false, imported: 0, skippedDuplicates: 0, skippedOverLimit: 0,
        message: 'Your StackVault connection expired. Generate a new connection token in StackVault → Extension and paste it into the Guardian popup.',
      };
    }
    const user = await userRes.json();

    const [toolsRes, profileRes] = await Promise.all([
      fetch(supabaseUrl + '/rest/v1/tools?select=name,platform&user_id=eq.' + user.id, { headers }),
      fetch(supabaseUrl + '/rest/v1/profiles?select=tier,trial_ends_at&id=eq.' + user.id, { headers }),
    ]);
    if (!toolsRes.ok) throw new Error('Could not read your vault (' + toolsRes.status + ')');
    const existingTools = await toolsRes.json();
    const profiles = profileRes.ok ? await profileRes.json() : [];
    const maxTools = self.StackVaultAppSumo.limitForProfile(profiles[0] || null);

    const plan = self.StackVaultAppSumo.planImport(existingTools, products, maxTools);

    let imported = 0;
    let failed = 0;
    for (const product of plan.toImport) {
      const insertRes = await fetch(supabaseUrl + '/rest/v1/tools', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          user_id: user.id,
          name: product.name,
          category: 'Other',
          platform: 'AppSumo',
          price: product.price != null ? product.price : 0,
          purchase_date: product.purchaseDate || null,
          tool_url: product.url || null,
          notes: 'Imported from AppSumo via StackVault Guardian',
        }),
      });
      if (insertRes.ok) imported++;
      else failed++;
    }

    await fetchTools();

    const parts = ['Imported ' + imported + ' tool' + (imported === 1 ? '' : 's') + ' to StackVault.'];
    if (plan.skippedDuplicates) parts.push(plan.skippedDuplicates + ' already in your vault (skipped).');
    if (plan.skippedOverLimit) parts.push(plan.skippedOverLimit + ' skipped — your plan tool limit is reached. Upgrade in StackVault to import the rest.');
    if (failed) parts.push(failed + ' failed to save — try again.');
    const message = parts.join(' ');

    await chrome.storage.local.set({
      lastAppSumoImport: { at: new Date().toISOString(), imported, message },
    });

    return {
      success: failed === 0,
      imported,
      skippedDuplicates: plan.skippedDuplicates,
      skippedOverLimit: plan.skippedOverLimit,
      failed,
      message,
    };
  } catch (err) {
    console.error('[Guardian] AppSumo import error:', err);
    return {
      success: false, imported: 0, skippedDuplicates: 0, skippedOverLimit: 0,
      message: 'Import failed: ' + (err.message || 'network error') + '. Check your connection and try again.',
    };
  }
}

async function checkForDuplicate(category, productName) {
  const similar = tools.filter(tool =>
    tool.category?.toLowerCase() === category?.toLowerCase()
  );

  if (similar.length > 0) {
    const leastUsed = similar.reduce((min, tool) =>
      (tool.times_used || 0) < (min.times_used || 0) ? tool : min
    );

    return {
      hasDuplicates: true,
      count: similar.length,
      leastUsed: leastUsed,
      leastUsedTime: leastUsed.times_used || 0
    };
  }

  return { hasDuplicates: false };
}
