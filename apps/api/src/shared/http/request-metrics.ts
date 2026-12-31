import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { log } from '../log.js';

const WINDOW = 1000;

/** Request log plus latency of the last requests served by this process. */
export class RequestMetrics {
  private readonly durations: number[] = [];
  private count = 0;

  readonly middleware = (request: Request, response: Response, next: NextFunction): void => {
    const startedAt = performance.now();
    const requestId = randomUUID();
    response.setHeader('X-Request-Id', requestId);
    response.on('finish', () => {
      const durationMs = Math.round((performance.now() - startedAt) * 10) / 10;
      this.durations[this.count % WINDOW] = durationMs;
      this.count += 1;
      log('traceproduct-api', 'http.request', {
        requestId,
        method: request.method,
        // The path only: query strings can carry what a person searched for.
        path: request.originalUrl.split('?')[0],
        status: response.statusCode,
        durationMs,
      });
    });
    next();
  };

  snapshot() {
    const sorted = [...this.durations].sort((a, b) => a - b);
    const at = (quantile: number) =>
      sorted.length
        ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * quantile))]!
        : null;
    return { requests: this.count, p50Ms: at(0.5), p95Ms: at(0.95) };
  }
}
