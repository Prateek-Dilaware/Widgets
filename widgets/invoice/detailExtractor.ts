export const script = `
(async function() {
  try {
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'widgets/invoice/detailExtractor.ts:dom',message:'detailExtractor started',data:{href:location.href,hasBody:!!document.body},timestamp:Date.now(),runId:'pre',hypothesisId:'H6'})}).catch(()=>{});
    // #endregion
    await new Promise(function(resolve) {
      var check = function() {
        try {
          if (document.body && document.body.innerText && document.body.innerText.includes('Invoice Information')) {
            resolve(true);
            return;
          }
        } catch {
          // ignore transient DOM errors
        }
        setTimeout(check, 300);
      };
      check();
    });

    function normalizeText(s) {
      return (s || '').replace(/\\s+/g, ' ').trim();
    }

    function getValue(label) {
      var target = normalizeText(label);
      if (!target) return null;

      var nodes = Array.from(document.querySelectorAll('div, span, p'));
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        var text = normalizeText(node.textContent || '');
        if (text === target) {
          var next = node.nextElementSibling;
          if (next) {
            var v = normalizeText(next.textContent || '');
            if (v) return v;
          }

          // Fallback: sometimes label and value are within same parent
          var parent = node.parentElement;
          if (parent) {
            var siblings = Array.from(parent.children || []);
            var idx = siblings.indexOf(node);
            if (idx >= 0 && idx + 1 < siblings.length) {
              var vv = normalizeText(siblings[idx + 1].textContent || '');
              if (vv) return vv;
            }
          }
        }
      }
      return null;
    }

    var extracted = {
      vendorName: getValue('Vendor Name'),
      email: getValue('Email'),
      gstin: getValue('GSTIN'),
      billingAddress: getValue('Billing Address'),
      shippingAddress: getValue('Shipping Address'),
      invoiceNumber: getValue('Invoice Number'),
      invoiceDate: getValue('Invoice Date'),
      category: getValue('Category'),
      amount: getValue('Amount'),
      baseAmount: getValue('Base Amount'),
      gst: getValue('GST'),
      sgst: getValue('SGST/UTGST'),
      cgst: getValue('CGST'),
      igst: getValue('IGST'),
      tds: getValue('TDS'),
      payableAmount: getValue('Payable Amount'),
    };

    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'widgets/invoice/detailExtractor.ts:dom',message:'detailExtractor extracted',data:{hasInvoiceInformation:document.body&&document.body.innerText?document.body.innerText.includes('Invoice Information'):false,keys:Object.keys(extracted),vendorName:extracted.vendorName,invoiceNumber:extracted.invoiceNumber,amount:extracted.amount},timestamp:Date.now(),runId:'pre',hypothesisId:'H6'})}).catch(()=>{});
    // #endregion

    return extracted;
  } catch (e) {
    return { error: (e && e.message) ? e.message : String(e) };
  }
})();
`;
