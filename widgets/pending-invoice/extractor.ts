export const script = `
(function() {
  const table = document.querySelector('table');
  if (!table) return { error: 'Pending invoice table not found' };

  const rows = Array.from(table.querySelectorAll('tbody tr'));
  if (rows.length === 0) return { error: 'No pending invoice rows found' };

  return rows.map(function(row, rowIndex) {
    const cells = Array.from(row.querySelectorAll('td'));
    if (cells.length < 10) return null;

    var detailsText = (cells[0].textContent || '').trim();
    var invoiceRef = '';
    var mRef = detailsText.match(/VI-[A-Z0-9]+-\\d+/);
    if (mRef) {
      invoiceRef = mRef[0];
    } else {
      var lines = detailsText.split('\\n').map(function(l) { return l.trim(); }).filter(Boolean);
      if (lines.length > 0) invoiceRef = lines[0];
    }

    var businessName = (cells[1].textContent || '').trim();
    var billNumber = (cells[2].textContent || '').trim();
    var billDate = (cells[3].textContent || '').trim();
    var amount = (cells[4].textContent || '').trim();
    var category = (cells[5].textContent || '').trim();
    var service = (cells[6].textContent || '').trim();
    var status = (cells[7].textContent || '').trim();
    var poNumber = (cells[8].textContent || '').trim();

    var viewId = null;
    var actionsCell = cells[9];
    var detailsCell = cells[0];

    var link = detailsCell.querySelector('a[href*="_id="]') || actionsCell.querySelector('a[href*="_id="]');
    if (link) {
      var match = link.getAttribute('href').match(/_id=([^&]+)/);
      if (match) viewId = match[1];
    }

    if (!viewId) {
      viewId = row.getAttribute('data-id') || row.getAttribute('data-row-id') || null;
    }

    if (!viewId) {
      var btn = actionsCell.querySelector('button, a');
      if (btn) {
        viewId = btn.getAttribute('data-id') || btn.getAttribute('data-invoice-id') || null;
        if (!viewId) {
          var onclick = btn.getAttribute('onclick') || '';
          var idMatch = onclick.match(/['\\\\"](\\\\d{5,})['\\\\"]/) || onclick.match(/(\\\\d{5,})/);
          if (idMatch) viewId = idMatch[1];
        }
      }
    }

    if (!viewId) {
      var anyLink = row.querySelector('a[href*="_id="]');
      if (anyLink) {
        var m = anyLink.getAttribute('href').match(/_id=([^&]+)/);
        if (m) viewId = m[1];
      }
    }

    if (!viewId) {
      var allLinks = row.querySelectorAll('a[href]');
      for (var i = 0; i < allLinks.length; i++) {
        var h = allLinks[i].getAttribute('href') || '';
        var m2 = h.match(/(?:^|[_&?])id=([^&\\s]+)/i) || h.match(/_id=([^&]+)/) || h.match(/\\/(\\d{5,})(?:\\?|$|\\/)/);
        if (m2 && /^\\d+$/.test(m2[1])) { viewId = m2[1]; break; }
      }
    }

    if (!viewId && row.dataset) {
      var ds = row.dataset;
      viewId = ds.rowId || ds.id || ds.invoiceId || ds.invoice_id || null;
    }

    if (!viewId) {
      for (var ai = 0; ai < row.attributes.length; ai++) {
        var attr = row.attributes[ai];
        if (/id|invoice/i.test(attr.name) && /^\\d+$/.test(attr.value)) {
          viewId = attr.value; break;
        }
      }
    }

    // Strategy 5: extract _id from React fiber tree
    if (!viewId) {
      var fiberKey = Object.keys(row).find(function(k) {
        return k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance');
      });
      if (fiberKey) {
        var fiber = row[fiberKey];
        var current = fiber;
        for (var fi = 0; fi < 25 && current; fi++) {
          var props = current.memoizedProps || current.pendingProps || current.props;
          if (props) {
            var candidate = props._id || props.invoiceId || props.id
              || (props.data && (props.data._id || props.data.id))
              || (props.row && (props.row._id || props.row.id))
              || (props.invoice && (props.invoice._id || props.invoice.id))
              || (props.item && (props.item._id || props.item.id))
              || (props.record && (props.record._id || props.record.id))
              || (props.rowData && (props.rowData._id || props.rowData.id))
              || (props.params && (props.params._id || props.params.id));
            if (candidate && typeof candidate !== 'boolean' && typeof candidate !== 'function') {
              var s = String(candidate);
              if (/^\\d+$/.test(s)) { viewId = s; break; }
            }
          }
          current = current.return || current._debugOwner;
        }
      }
    }

    if (!viewId && fiberKey && row[fiberKey]) {
      var f2 = row[fiberKey];
      var cur2 = f2;
      for (var fj = 0; fj < 20 && cur2; fj++) {
        var c = cur2.child;
        while (c) {
          var p = c.memoizedProps || c.pendingProps || c.props;
          if (p && (p.row || p.data || p.record)) {
            var r = p.row || p.data || p.record;
            var idVal = r._id || r.id || r.invoiceId;
            if (idVal && /^\\d+$/.test(String(idVal))) { viewId = String(idVal); break; }
          }
          c = c.sibling;
        }
        if (viewId) break;
        cur2 = cur2.return;
      }
    }

    // #region agent log
    if (!viewId && rowIndex === 0) {
      try {
        var btn0 = actionsCell ? actionsCell.querySelector('button, a') : null;
        var rowAttrNames = [];
        for (var rai = 0; rai < row.attributes.length; rai++) rowAttrNames.push(row.attributes[rai].name);
        var btnAttrNames = [];
        if (btn0 && btn0.attributes) {
          for (var bai = 0; bai < btn0.attributes.length; bai++) btnAttrNames.push(btn0.attributes[bai].name);
        }
        var rowDatasetKeys = row.dataset ? Object.keys(row.dataset) : [];
        var fiberKeysRow = Object.keys(row).filter(function(k){return k.startsWith('__reactFiber')||k.startsWith('__reactInternalInstance');}).slice(0,3);
        var fiberKeysBtn = btn0 ? Object.keys(btn0).filter(function(k){return k.startsWith('__reactFiber')||k.startsWith('__reactInternalInstance');}).slice(0,3) : [];
        fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{
          method:'POST',
          headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},
          body:JSON.stringify({
            sessionId:'326509',
            location:'widgets/pending-invoice/extractor.ts:firstRow',
            message:'viewId unresolved for first row',
            data:{
              cellCount: cells.length,
              invoiceRef: invoiceRef,
              hasButton: !!btn0,
              rowAttrNames: rowAttrNames.join(','),
              rowDatasetKeys: rowDatasetKeys.join(','),
              btnAttrNames: btnAttrNames.join(','),
              btnText: btn0 ? (btn0.textContent || '').trim().slice(0,40) : '',
              btnHtmlSnippet: btn0 ? (btn0.outerHTML || '').slice(0,200) : '',
              fiberKeysRow: fiberKeysRow.join(','),
              fiberKeysBtn: fiberKeysBtn.join(','),
            },
            timestamp:Date.now(),
            runId:'run1',
            hypothesisId:'E4'
          })
        }).catch(function(){});
      } catch(e) {}
    }
    // #endregion

    return {
      invoiceRef: invoiceRef,
      businessName: businessName,
      billNumber: billNumber,
      billDate: billDate,
      amount: amount,
      category: category,
      service: service,
      status: status,
      poNumber: poNumber,
      viewId: viewId
    };
  }).filter(Boolean);
})();
`;
