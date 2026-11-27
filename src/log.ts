// The one place that writes to the console. Workers send console output to their logs.
export interface Logger {
  info: (message: string, details?: Record<string, unknown>) => void
  error: (message: string, details?: Record<string, unknown>) => void
}

export const consoleLogger: Logger = {
  info: (message, details) => console.log(JSON.stringify({ level: 'info', message, ...details })),
  error: (message, details) =>
    console.error(JSON.stringify({ level: 'error', message, ...details })),
}

export const silentLogger: Logger = { info: () => {}, error: () => {} }
