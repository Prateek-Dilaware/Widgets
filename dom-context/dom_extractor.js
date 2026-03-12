async function extractWebpageContext() {

  const report = {
    url: location.href,
    title: document.title,
    tables: [],
    buttons: [],
    forms: [],
    inputs: [],
    links: [],
    timelines: [],
    panels: [],
    statusElements: [],
    descriptionLists: [],
    sections: [],
    apiCalls: []
  };

  function sel(el) {
    if (el.id) return `#${el.id}`;
    if (el.getAttribute("role"))
      return `${el.tagName.toLowerCase()}[role="${el.getAttribute("role")}"]`;

    for (let attr of el.attributes) {
      if (attr.name.startsWith("data-"))
        return `${el.tagName.toLowerCase()}[${attr.name}]`;
    }

    const cls = el.className?.toString().trim();
    if (cls) {
      const first = cls.split(/\s+/).slice(0, 2).join(".");
      return `${el.tagName.toLowerCase()}.${first}`;
    }

    return el.tagName.toLowerCase();
  }

  // -------- TABLES --------
  document.querySelectorAll("table,[role='grid']").forEach((table, i) => {
    const headers = [...table.querySelectorAll("th,[role='columnheader']")]
      .map(h => h.innerText.trim())
      .filter(Boolean);

    const rows = [...table.querySelectorAll("tr,[role='row']")]
      .slice(0, 5)
      .map(row =>
        [...row.querySelectorAll("td,[role='gridcell']")]
          .map(cell => cell.innerText.trim())
      );

    report.tables.push({ index: i, selector: sel(table), headers, sampleRows: rows });
  });

  // -------- BUTTONS --------
  document.querySelectorAll("button,[role='button']").forEach(btn => {
    report.buttons.push({ text: btn.innerText.trim(), selector: sel(btn) });
  });

  // -------- FORMS --------
  document.querySelectorAll("form").forEach((form, i) => {
    report.forms.push({ index: i, selector: sel(form) });
  });

  // -------- INPUTS --------
  document.querySelectorAll("input,textarea,select").forEach(input => {
    report.inputs.push({
      type: input.type,
      name: input.name,
      placeholder: input.placeholder,
      selector: sel(input)
    });
  });

  // -------- LINKS --------
  document.querySelectorAll("a[href]").forEach(link => {
    report.links.push({ text: link.innerText.trim(), href: link.href });
  });

  // -------- TIMELINES / STEPPERS --------
  const timelineSelectors = [
    '[class*="timeline"]', '[class*="Timeline"]',
    '[class*="stepper"]',  '[class*="Stepper"]',
    '[class*="MuiStep"]',  '[class*="MuiStepper"]',
    '[class*="progress-tracker"]', '[class*="ProgressTracker"]',
    '[class*="tracker"]',  '[class*="Tracker"]',
    '[class*="status-flow"]', '[class*="StatusFlow"]',
    '[role="list"]',
    'ol:not(table ol)'
  ];

  const seenTimelines = new Set();
  document.querySelectorAll(timelineSelectors.join(",")).forEach((root, i) => {
    if (seenTimelines.has(root)) return;
    seenTimelines.add(root);

    const steps = [...root.children].map((child, idx) => {
      const text = child.innerText.trim().replace(/\s+/g, " ");
      if (!text) return null;
      return {
        index: idx,
        text,
        classes: child.className?.toString().split(/\s+/).slice(0, 3).join(" ") || "",
        ariaLabel: child.getAttribute("aria-label") || "",
        ariaCurrent: child.getAttribute("aria-current") || "",
        dataStatus: child.getAttribute("data-status") ||
                    child.getAttribute("data-state") ||
                    child.getAttribute("data-active") || ""
      };
    }).filter(Boolean);

    if (steps.length > 1) {
      report.timelines.push({
        index: i,
        selector: sel(root),
        classes: root.className?.toString().split(/\s+/).slice(0, 3).join(" ") || "",
        stepCount: steps.length,
        steps
      });
    }
  });

  // -------- PANELS / DRAWERS / MODALS --------
  const panelSelectors = [
    '[role="dialog"]',        '[role="complementary"]',
    '[class*="drawer"]',      '[class*="Drawer"]',
    '[class*="MuiDrawer"]',   '[class*="modal"]',
    '[class*="Modal"]',       '[class*="MuiModal"]',
    '[class*="panel"]',       '[class*="Panel"]',
    '[class*="sidebar"]',     '[class*="Sidebar"]',
    '[class*="detail"]',      '[class*="Detail"]',
    '[class*="slideout"]',    '[class*="SlideOut"]',
    '[class*="offcanvas"]',   '[class*="sheet"]',
    '[class*="Sheet"]'
  ];

  const seenPanels = new Set();
  document.querySelectorAll(panelSelectors.join(",")).forEach((panel, i) => {
    if (seenPanels.has(panel)) return;
    for (const seen of seenPanels) {
      if (seen.contains(panel) || panel.contains(seen)) return;
    }
    seenPanels.add(panel);

    const headings = [...panel.querySelectorAll("h1,h2,h3,h4,h5,h6")]
      .map(h => h.innerText.trim())
      .filter(Boolean);

    const keyValuePairs = [];

    panel.querySelectorAll('label, [class*="label"], [class*="Label"]').forEach(label => {
      const labelText = label.innerText.trim();
      if (!labelText || labelText.length > 100) return;
      const sibling = label.nextElementSibling;
      const value = sibling ? sibling.innerText.trim().substring(0, 200) : "";
      keyValuePairs.push({ label: labelText, value });
    });

    panel.querySelectorAll("dl").forEach(dl => {
      const dts = dl.querySelectorAll("dt");
      dts.forEach(dt => {
        const dd = dt.nextElementSibling;
        keyValuePairs.push({
          label: dt.innerText.trim(),
          value: dd ? dd.innerText.trim().substring(0, 200) : ""
        });
      });
    });

    const rawText = panel.innerText.trim();
    if (rawText.length < 10) return;

    report.panels.push({
      index: i,
      selector: sel(panel),
      classes: panel.className?.toString().split(/\s+/).slice(0, 3).join(" ") || "",
      headings,
      keyValuePairs: keyValuePairs.slice(0, 50),
      textPreview: rawText.substring(0, 3000)
    });
  });

  // -------- STATUS BADGES / CHIPS --------
  const chipSelectors = [
    '[class*="chip"]',   '[class*="Chip"]',
    '[class*="MuiChip"]',
    '[class*="badge"]',  '[class*="Badge"]',
    '[class*="tag"]',    '[class*="Tag"]',
    '[class*="status"]', '[class*="Status"]',
    '[class*="pill"]',   '[class*="Pill"]'
  ];

  const seenChipTexts = new Set();
  document.querySelectorAll(chipSelectors.join(",")).forEach(chip => {
    const text = chip.innerText.trim();
    if (!text || text.length > 100 || seenChipTexts.has(text)) return;
    seenChipTexts.add(text);
    report.statusElements.push({
      text,
      classes: chip.className?.toString().split(/\s+/).slice(0, 3).join(" ") || "",
      selector: sel(chip)
    });
  });

  // -------- DESCRIPTION LISTS / KEY-VALUE PAIRS --------
  document.querySelectorAll("dl").forEach((dl, i) => {
    const pairs = [];
    dl.querySelectorAll("dt").forEach(dt => {
      const dd = dt.nextElementSibling;
      if (dd && dd.tagName === "DD") {
        pairs.push({ key: dt.innerText.trim(), value: dd.innerText.trim().substring(0, 200) });
      }
    });
    if (pairs.length > 0) {
      report.descriptionLists.push({ index: i, selector: sel(dl), pairs });
    }
  });

  // -------- VISIBLE SECTIONS (catch-all for non-table content) --------
  const sectionSelectors = [
    "section", "article",
    '[role="region"]',
    '[role="tabpanel"]',
    '[class*="card"]',    '[class*="Card"]',
    '[class*="MuiCard"]',
    '[class*="content"]', '[class*="Content"]',
    '[class*="invoice-"]','[class*="Invoice"]'
  ];

  const seenSections = new Set();
  document.querySelectorAll(sectionSelectors.join(",")).forEach((sec, i) => {
    if (seenSections.has(sec)) return;
    for (const seen of seenSections) {
      if (seen.contains(sec)) return;
    }
    seenSections.add(sec);

    const text = sec.innerText.trim();
    if (text.length < 30 || text.length > 10000) return;

    report.sections.push({
      index: i,
      selector: sel(sec),
      ariaLabel: sec.getAttribute("aria-label") || "",
      classes: sec.className?.toString().split(/\s+/).slice(0, 3).join(" ") || "",
      preview: text.substring(0, 800)
    });
  });

  // -------- API CALL DETECTION --------
  const perf = performance.getEntriesByType("resource");

  perf.forEach(entry => {
    if (entry.initiatorType === "fetch" || entry.initiatorType === "xmlhttprequest") {
      report.apiCalls.push(entry.name);
    }
  });

  copy(JSON.stringify(report, null, 2));

  console.log("Webpage context copied to clipboard");

}

extractWebpageContext();
