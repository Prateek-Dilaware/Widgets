import { BrowserWindow } from 'electron';
import { executeScript } from '../automation/scriptRunner';

export async function extractTableData(
  win: BrowserWindow,
  tableSelector: string = 'table',
): Promise<Record<string, string>[]> {
  const script = `
    (function() {
      const table = document.querySelector('${tableSelector}');
      if (!table) return [];
      const headers = Array.from(table.querySelectorAll('thead th')).map(th => th.textContent?.trim() || '');
      const rows = Array.from(table.querySelectorAll('tbody tr'));
      return rows.map(row => {
        const cells = Array.from(row.querySelectorAll('td'));
        const obj = {};
        cells.forEach((cell, i) => { obj[headers[i] || 'col_' + i] = cell.textContent?.trim() || ''; });
        return obj;
      });
    })();
  `;
  return (await executeScript(win, script)) as Record<string, string>[];
}

export async function extractPageMeta(
  win: BrowserWindow,
): Promise<{ title: string; url: string; timestamp: string }> {
  const script = `
    (function() {
      return {
        title: document.title,
        url: window.location.href,
        timestamp: new Date().toISOString()
      };
    })();
  `;
  return (await executeScript(win, script)) as { title: string; url: string; timestamp: string };
}

export async function extractElementText(
  win: BrowserWindow,
  selector: string,
): Promise<string | null> {
  const script = `document.querySelector('${selector}')?.textContent?.trim() || null`;
  return (await executeScript(win, script)) as string | null;
}
