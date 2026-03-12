type LogLevel = 'info' | 'warn' | 'error' | 'debug';

const LOG_COLORS: Record<LogLevel, string> = {
  info: '\x1b[36m',
  warn: '\x1b[33m',
  error: '\x1b[31m',
  debug: '\x1b[90m',
};

const RESET = '\x1b[0m';

function formatMessage(level: LogLevel, tag: string, message: string): string {
  const timestamp = new Date().toISOString();
  return `${LOG_COLORS[level]}[${timestamp}] [${level.toUpperCase()}] [${tag}]${RESET} ${message}`;
}

export function createLogger(tag: string) {
  return {
    info: (msg: string, ...args: unknown[]) =>
      console.log(formatMessage('info', tag, msg), ...args),
    warn: (msg: string, ...args: unknown[]) =>
      console.warn(formatMessage('warn', tag, msg), ...args),
    error: (msg: string, ...args: unknown[]) =>
      console.error(formatMessage('error', tag, msg), ...args),
    debug: (msg: string, ...args: unknown[]) =>
      console.debug(formatMessage('debug', tag, msg), ...args),
  };
}
