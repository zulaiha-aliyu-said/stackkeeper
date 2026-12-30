// StackVault Guardian v2 - Popup Script

document.addEventListener('DOMContentLoaded', async () => {
  const status = await sendMessage({ type: 'GET_STATUS' });
  
  if (status?.connected) {
    showConnectedView(status);
  } else {
    showDisconnectedView();
  }
  
  // Connect button
  document.getElementById('connectBtn').addEventListener('click', async () => {
    const msgEl = document.getElementById('connectMsg');
    const input = document.getElementById('tokenInput').value.trim();
    
    if (!input) {
      msgEl.className = 'error-msg';
      msgEl.textContent = 'Please paste a connection token.';
      return;
    }
    
    try {
      const parsed = JSON.parse(atob(input));
      if (!parsed.supabaseUrl || !parsed.supabaseKey || !parsed.accessToken) {
        throw new Error('Invalid token format');
      }
      
      const result = await sendMessage({
        type: 'CONNECT',
        ...parsed
      });
      
      if (result?.success) {
        msgEl.className = 'success-msg';
        msgEl.textContent = 'Connected! Loaded ' + (result.toolCount || 0) + ' tools.';
        setTimeout(() => {
          const newStatus = { connected: true, toolCount: result.toolCount, pendingSync: 0 };
          showConnectedView(newStatus);
        }, 1000);
      } else {
        msgEl.className = 'error-msg';
        msgEl.textContent = 'Connection failed. Try generating a new token.';
      }
    } catch (e) {
      msgEl.className = 'error-msg';
      msgEl.textContent = 'Invalid token. Please copy the full token from StackVault.';
    }
  });
  
  // Disconnect button
  document.getElementById('disconnectBtn').addEventListener('click', async () => {
    await sendMessage({ type: 'DISCONNECT' });
    showDisconnectedView();
  });
  
  // Refresh button
  document.getElementById('refreshBtn').addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.textContent = 'Refreshing...';
    const result = await sendMessage({ type: 'REFRESH_TOOLS' });
    btn.textContent = '↻ Refresh Tools';
    if (result?.success) {
      await loadToolList();
      document.getElementById('toolCount').textContent = result.toolCount || 0;
    }
  });
  
  // AppSumo products page (import button is injected there)
  document.getElementById('openAppSumoBtn')?.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://appsumo.com/account/products/' });
  });

  // Optional host permission for usage tracking on tool websites
  const trackingBtn = document.getElementById('trackingBtn');
  if (trackingBtn) {
    const granted = await chrome.permissions.contains({ origins: ['<all_urls>'] });
    trackingBtn.textContent = granted ? '✓ Usage tracking enabled' : 'Enable usage tracking';
    trackingBtn.disabled = granted;
    trackingBtn.addEventListener('click', async () => {
      const ok = await chrome.permissions.request({ origins: ['<all_urls>'] });
      trackingBtn.textContent = ok ? '✓ Usage tracking enabled' : 'Enable usage tracking';
      trackingBtn.disabled = ok;
    });
  }

  // Last AppSumo import result
  chrome.storage.local.get(['lastAppSumoImport'], (result) => {
    const el = document.getElementById('lastImport');
    if (el && result.lastAppSumoImport?.message) {
      el.textContent = 'Last import: ' + result.lastAppSumoImport.message;
    }
  });

  // Dashboard link
  document.getElementById('openDashboard').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: 'https://stackvault.pages.dev/dashboard' });
  });
});

function showConnectedView(status) {
  document.getElementById('connectedView').style.display = 'block';
  document.getElementById('disconnectedView').style.display = 'none';
  document.getElementById('statusDot').className = 'status-dot connected';
  document.getElementById('statusText').textContent = 'Connected';
  document.getElementById('toolCount').textContent = status.toolCount || 0;
  document.getElementById('pendingSync').textContent = status.pendingSync || 0;
  
  if (status.activeToolId) {
    document.getElementById('activeTracking').style.display = 'flex';
    // Find tool name
    sendMessage({ type: 'GET_TOOLS' }).then(res => {
      const tool = res?.tools?.find(t => t.id === status.activeToolId);
      document.getElementById('activeToolName').textContent = tool?.name || 'Unknown';
    });
  }
  
  loadToolList();
}

function showDisconnectedView() {
  document.getElementById('connectedView').style.display = 'none';
  document.getElementById('disconnectedView').style.display = 'block';
  document.getElementById('statusDot').className = 'status-dot disconnected';
  document.getElementById('statusText').textContent = 'Not connected';
}

async function loadToolList() {
  const res = await sendMessage({ type: 'GET_TOOLS' });
  const tools = res?.tools || [];
  const list = document.getElementById('toolList');
  
  if (tools.length === 0) {
    list.innerHTML = '<div class="empty-state">No tools with URLs found.<br>Add tool URLs in StackVault to enable tracking.</div>';
    return;
  }
  
  // Only show tools that have a tool_url
  const trackable = tools.filter(t => t.tool_url);
  
  if (trackable.length === 0) {
    list.innerHTML = '<div class="empty-state">No tools with URLs set.<br>Add URLs to your tools in StackVault.</div>';
    return;
  }
  
  list.innerHTML = trackable.map(tool => {
    let domain = '';
    try { domain = new URL(tool.tool_url).hostname; } catch {}
    return `
      <div class="tool-item">
        <div>
          <div>${tool.name}</div>
          <div class="tool-domain">${domain}</div>
        </div>
        <span class="tracking-badge">auto</span>
      </div>
    `;
  }).join('');
}

function sendMessage(msg) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response) => {
      resolve(response);
    });
  });
}
