export function getScript(action: 'activate' | 'deactivate'): string {
  const targetText = action === 'activate' ? 'Activated Employee' : 'Deactive Employee';

  return `
  (function() {
    return new Promise(function(resolve) {
      var targetText = '${targetText}';
      
      // 1. Find the card title
      var elements = Array.from(document.querySelectorAll('*')).filter(function(el) {
        return el.textContent.trim() === targetText && el.children.length === 0;
      });

      if (elements.length === 0) {
        resolve({ error: 'Could not find the card: ' + targetText });
        return;
      }

      // 2. Traverse up to find the card container and its initial Upload button
      var cardUploadBtn;
      for (var i = 0; i < elements.length; i++) {
        var parent = elements[i].parentElement;
        var attempts = 0;
        
        while (parent && parent.tagName !== 'BODY' && attempts < 5) {
          var btns = Array.from(parent.querySelectorAll('button'));
          var btn = btns.find(function(b) { return b.textContent.trim() === 'Upload'; });
          
          if (btn) {
            cardUploadBtn = btn;
            break;
          }
          parent = parent.parentElement;
          attempts++;
        }
        if (cardUploadBtn) break;
      }

      if (!cardUploadBtn) {
        resolve({ error: 'Initial Upload button not found inside the ' + targetText + ' card' });
        return;
      }

      // Click the card's button to trigger the modal
      cardUploadBtn.click();

      // 3. Poll for the modal to appear and trigger the OS file picker
      var modalAttempts = 0;
      var interval = setInterval(function() {
        modalAttempts++;
        
        // The modal will inject a file input into the DOM
        var fileInput = document.querySelector('input[type="file"]');
        
        if (fileInput) {
          clearInterval(interval);
          
          // Trigger the actual OS file dialog immediately
          fileInput.click();
          resolve({ success: true, message: 'Modal opened and OS file picker triggered' });
          
        } else if (modalAttempts >= 20) { // Timeout after 10 seconds
          clearInterval(interval);
          resolve({ error: 'Upload modal did not appear after clicking the card' });
        }
      }, 500);
    });
  })();
  `;
}