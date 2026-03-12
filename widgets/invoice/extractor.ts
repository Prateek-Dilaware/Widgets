export const script = `
(function() {
  const table = document.querySelector('table');
  if (!table) return { error: 'Invoice table not found' };

  const rows = Array.from(table.querySelectorAll('tbody tr'));
  if (rows.length === 0) return { error: 'No invoice rows found' };

  return rows.map(function(row) {
    const cells = Array.from(row.querySelectorAll('td'));
    if (cells.length < 10) return null;

    var detailsText = (cells[0].textContent || '').trim();
    var invoiceRef = '';
    var lines = detailsText.split('\\n').map(function(l) { return l.trim(); }).filter(Boolean);
    if (lines.length > 0) invoiceRef = lines[0];

    var businessName = (cells[1].textContent || '').trim();
    var billNumber = (cells[2].textContent || '').trim();
    var billDate = (cells[3].textContent || '').trim();
    var amount = (cells[4].textContent || '').trim();
    var category = (cells[5].textContent || '').trim();
    var service = (cells[6].textContent || '').trim();
    var status = (cells[7].textContent || '').trim();
    var poNumber = (cells[8].textContent || '').trim();

    // Try to extract the invoice _id for the View link
    var viewId = null;
    var actionsCell = cells[9];

    // Strategy 1: look for <a> with href containing _id
    var link = actionsCell.querySelector('a[href*="_id="]');
    if (link) {
      var match = link.getAttribute('href').match(/_id=([^&]+)/);
      if (match) viewId = match[1];
    }

    // Strategy 2: look for data-id on the row or button
    if (!viewId) {
      viewId = row.getAttribute('data-id') || row.getAttribute('data-row-id') || null;
    }

    // Strategy 3: look for an onclick or data attribute on the View button
    if (!viewId) {
      var btn = actionsCell.querySelector('button, a');
      if (btn) {
        viewId = btn.getAttribute('data-id') || btn.getAttribute('data-invoice-id') || null;
        if (!viewId) {
          var onclick = btn.getAttribute('onclick') || '';
          var idMatch = onclick.match(/['\\"](\\d{5,})['\\"]/) || onclick.match(/(\\d{5,})/);
          if (idMatch) viewId = idMatch[1];
        }
      }
    }

    // Strategy 4: check URL params if the row has a link anywhere
    if (!viewId) {
      var anyLink = row.querySelector('a[href*="_id="]');
      if (anyLink) {
        var m = anyLink.getAttribute('href').match(/_id=([^&]+)/);
        if (m) viewId = m[1];
      }
    }

    // Strategy 5: extract _id from React fiber tree
    if (!viewId) {
      var fiberKey = Object.keys(row).find(function(k) {
        return k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$');
      });
      if (fiberKey) {
        var fiber = row[fiberKey];
        var current = fiber;
        for (var fi = 0; fi < 15 && current; fi++) {
          var props = current.memoizedProps || current.pendingProps;
          if (props) {
            var candidate = props._id || props.invoiceId
              || (props.data && (props.data._id || props.data.id))
              || (props.row && (props.row._id || props.row.id))
              || (props.invoice && (props.invoice._id || props.invoice.id))
              || (props.item && (props.item._id || props.item.id));
            if (candidate && typeof candidate !== 'boolean' && typeof candidate !== 'function') {
              viewId = String(candidate);
              break;
            }
          }
          current = current.return;
        }
      }
    }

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
