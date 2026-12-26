import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { RequestWithId } from '../middleware/request-id.middleware';

@Injectable()
export class ResponseTimeInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseTimeInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & Partial<RequestWithId>>();
    const response = http.getResponse<Response>();
    const startedAt = process.hrtime.bigint();

    return next.handle().pipe(
      tap({
        next: () => {
          this.logDuration(request, response.statusCode, startedAt);
        },
        error: () => {
          this.logDuration(request, response.statusCode, startedAt);
        },
      }),
    );
  }

  private logDuration(
    request: Request & Partial<RequestWithId>,
    statusCode: number,
    startedAt: bigint,
  ): void {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    this.logger.log({
      requestId: request.id ?? 'unknown',
      method: request.method,
      url: request.originalUrl ?? request.url,
      statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    });
  }
}
