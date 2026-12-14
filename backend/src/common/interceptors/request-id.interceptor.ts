import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request & { requestId?: string }>();
    const res = http.getResponse<Response>();

    const incomingId = req.headers['x-request-id'];
    const requestId =
      typeof incomingId === 'string' && incomingId.trim().length > 0
        ? incomingId.trim()
        : uuidv4();

    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    const startedAt = Date.now();
    return next.handle().pipe(
      tap(() => {
        if (process.env.NODE_ENV !== 'test') {
          const durationMs = Date.now() - startedAt;
          console.info(
            JSON.stringify({
              level: 'info',
              requestId,
              method: req.method,
              path: req.originalUrl,
              statusCode: res.statusCode,
              durationMs,
              ts: new Date().toISOString(),
            }),
          );
        }
      }),
    );
  }
}
