// StackVault Guardian - Deal Site Content Script
(function() {
  'use strict';
  
  setTimeout(scanPage, 2000);
  
  function scanPage() {
    const category = extractCategory();
    const productName = extractProductName();
    
    if (category || productName) {
      checkForDuplicates(category, productName);
    }
  }
  
  function extractCategory() {
    const categoryEl = document.querySelector('[data-category]') ||
                       document.querySelector('.product-category') ||
                       document.querySelector('.breadcrumb a:last-child');
    
    if (categoryEl) {
      return categoryEl.textContent?.trim() || categoryEl.getAttribute('data-category');
    }
    
    const metaKeywords = document.querySelector('meta[name="keywords"]');
    if (metaKeywords) {
      const keywords = metaKeywords.content.split(',');
      const categories = ['AI', 'Writing', 'SEO', 'Marketing', 'Design', 'Video', 'Audio', 'Productivity', 'CRM', 'Email'];
      for (const keyword of keywords) {
        for (const cat of categories) {
          if (keyword.toLowerCase().includes(cat.toLowerCase())) {
            return cat;
          }
        }
      }
    }
    
    return null;
  }
  
  function extractProductName() {
    const titleEl = document.querySelector('h1') ||
                    document.querySelector('[data-product-name]') ||
                    document.querySelector('.product-title');
    
    return titleEl?.textContent?.trim() || document.title.split('|')[0]?.trim();
  }
  
  async function checkForDuplicates(category, productName) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CHECK_DUPLICATE',
        category,
        productName
      });
      
      if (response?.hasDuplicates) {
        showWarningPopup(response);
      }
    } catch (error) {
      console.log('StackVault Guardian: Could not check duplicates', error);
    }
  }
  
  function showWarningPopup(data) {
    const existing = document.getElementById('stackvault-guardian-popup');
    if (existing) existing.remove();
    
    const popup = document.createElement('div');
    popup.id = 'stackvault-guardian-popup';
    popup.innerHTML = `
      <div style="
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 999999;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
        border: 2px solid #f97316;
        border-radius: 12px;
        padding: 20px;
        max-width: 350px;
        box-shadow: 0 20px 40px rgba(0,0,0,0.4);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #fff;
        animation: svGuardianSlideIn 0.3s ease-out;
      ">
        <style>
          @keyframes svGuardianSlideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
          }
        </style>
        
        <div style="display: flex; align-items: start; gap: 12px;">
          <div style="
            background: #f97316;
            border-radius: 50%;
            width: 40px;
            height: 40px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          ">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2">
              <path d="M12 9v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"/>
            </svg>
          </div>
          
          <div style="flex: 1;">
            <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600; color: #f97316;">
              🛑 Hold on!
            </h3>
            <p style="margin: 0 0 12px 0; font-size: 14px; line-height: 1.5; color: #e5e5e5;">
              You already own <strong style="color: #fff;">${data.count} similar tool${data.count > 1 ? 's' : ''}</strong> in this category.
            </p>
            
            ${data.leastUsed ? `<div style="
              background: rgba(249, 115, 22, 0.1);
              border: 1px solid rgba(249, 115, 22, 0.3);
              border-radius: 8px;
              padding: 12px;
              margin-bottom: 12px;
            ">
              <p style="margin: 0; font-size: 13px; color: #fbbf24;">
                <strong>${data.leastUsed.name}</strong> has only been used <strong style="color: #ef4444;">${data.leastUsedTime} time${data.leastUsedTime !== 1 ? 's' : ''}</strong>.
              </p>
            </div>` : ''}
            
            <p style="margin: 0; font-size: 14px; font-weight: 500; color: #fff;">
              Do you really need this one?
            </p>
          </div>
          
          <button onclick="this.closest('#stackvault-guardian-popup').remove()" style="
            background: none; border: none; color: #888; cursor: pointer; padding: 4px; font-size: 20px; line-height: 1;
          ">×</button>
        </div>
        
        <div style="display: flex; gap: 8px; margin-top: 16px;">
          <button onclick="this.closest('#stackvault-guardian-popup').remove()" style="
            flex: 1; background: #22c55e; color: white; border: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer;
          ">I'll use what I have</button>
          <button onclick="this.closest('#stackvault-guardian-popup').remove()" style="
            background: transparent; color: #888; border: 1px solid #444; padding: 10px 16px; border-radius: 6px; font-size: 13px; cursor: pointer;
          ">Buy anyway</button>
        </div>
      </div>
    `;
    
    document.body.appendChild(popup);
    setTimeout(() => popup.remove(), 30000);
  }
})();
