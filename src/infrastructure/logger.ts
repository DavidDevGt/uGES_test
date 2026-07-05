/*
 * Logger - Infrastructure Concern
 * Implements: Single Responsibility, Facade Pattern
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  data?: unknown;
  timestamp: string;
}

const MAX_BUFFER_SIZE = 200;

export class Logger {
  private static instance: Logger;
  private readonly buffer: LogEntry[] = [];

  private constructor(private readonly prefix: string = 'TU-DIA') {}

  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  debug(message: string, data?: unknown): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: unknown): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: unknown): void {
    this.log('warn', message, data);
  }

  error(message: string, error?: Error | unknown): void {
    this.log('error', message, error);
  }

  private log(level: LogLevel, message: string, data?: unknown): void {
    const entry: LogEntry = {
      level,
      message,
      data,
      timestamp: new Date().toISOString()
    };

    this.buffer.push(entry);
    if (this.buffer.length > MAX_BUFFER_SIZE) this.buffer.shift();

    if (level === 'error' || level === 'warn' || import.meta.env.DEV) {
      const output = `[${entry.timestamp}] ${this.prefix} ${level.toUpperCase()}: ${message}`;
      if (level === 'error') console.error(output, data);
      else if (level === 'warn') console.warn(output, data);
      // eslint-disable-next-line no-console -- Logger es la fachada sancionada de console
      else console.log(output, data);
    }
  }

  getLogs(): LogEntry[] {
    return [...this.buffer];
  }

  clear(): void {
    this.buffer.length = 0;
  }
}

export const logger = Logger.getInstance();
