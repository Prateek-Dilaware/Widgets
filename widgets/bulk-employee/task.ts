import type { WidgetContext } from '../../main/widgetEngine';

const BULK_MAPPING_URL = 'https://corporate.dice.tech/app/control/others/bulkmapping';
const WAIT_TIMEOUT_MS = 15000;
const POLL_INTERVAL_MS = 500;

const WAIT_FOR_BUTTONS_SCRIPT = `
(function() {
  return document.querySelectorAll('button.btn.mt2').length > 0;
})();
`;

export async function execute(
  context: WidgetContext,
  params?: Record<string, unknown>
): Promise<unknown> {
  const action = (params?.action as 'activate' | 'deactivate') || 'activate';
  
  // Open the visible scraping window
  const win = await context.openWindow(BULK_MAPPING_URL);

  try {
    const startTime = Date.now();
    let isReady = false;

    // Poll until the bulk mapping cards have rendered on the screen
    while (Date.now() - startTime < WAIT_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      try {
        isReady = (await context.executeScript(win, WAIT_FOR_BUTTONS_SCRIPT)) as boolean;
        if (isReady) break;
      } catch {
        // Page still loading
      }
    }

    if (!isReady) {
      throw new Error('Bulk mapping page did not load within timeout');
    }

    // Run the extractor to find and click the correct upload button
    const { getScript } = require('./extractor');
    const result = await context.executeScript(win, getScript(action));

    if (result && typeof result === 'object' && 'error' in (result as Record<string, unknown>)) {
      throw new Error((result as { error: string }).error);
    }

    // Note: We intentionally DO NOT call context.closeWindow(win) here.
    // The user needs the window to stay open to interact with the OS file upload dialog.
    return result;

  } catch (err) {
    // We only clean up the window if the automation failed
    context.closeWindow(win);
    throw err;
  }
}