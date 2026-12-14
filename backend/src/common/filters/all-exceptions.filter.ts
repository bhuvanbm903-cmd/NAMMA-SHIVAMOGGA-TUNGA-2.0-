import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { BilingualHttpException, FieldErrorItem } from '../errors/api-error';

export interface Rfc7807ProblemEnvelope {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  message_en: string;
  message_kn: string;
  fieldErrors: FieldErrorItem[];
  requestId: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { requestId?: string }>();
    const res = ctx.getResponse<Response>();
    const requestId =
      req?.requestId ??
      (typeof req?.headers?.['x-request-id'] === 'string'
        ? req.headers['x-request-id']
        : 'req-unknown');
    const instance = req?.originalUrl ?? '/';

    if (exception instanceof BilingualHttpException) {
      const status = exception.getStatus();
      const payload: Rfc7807ProblemEnvelope = {
        type: `https://api.shivamogga.gov.in/errors/${exception.errorCode.toLowerCase()}`,
        title: exception.errorCode,
        status,
        detail: exception.messageEn,
        instance,
        code: exception.errorCode,
        message_en: exception.messageEn,
        message_kn: exception.messageKn,
        fieldErrors: exception.fieldErrors,
        requestId,
      };
      res.status(status).type('application/problem+json').json(payload);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const raw = exception.getResponse();
      const fieldErrors: FieldErrorItem[] = [];
      let messageEn = exception.message;

      if (typeof raw === 'object' && raw !== null && 'message' in raw) {
        const msg = (raw as { message: unknown }).message;
        if (Array.isArray(msg)) {
          messageEn = 'Request validation failed';
          for (const item of msg) {
            fieldErrors.push({ field: 'body', message: String(item) });
          }
        } else if (typeof msg === 'string') {
          messageEn = msg;
        }
      }

      const code = `HTTP_${status}`;
      const payload: Rfc7807ProblemEnvelope = {
        type: `https://api.shivamogga.gov.in/errors/${code.toLowerCase()}`,
        title: code,
        status,
        detail: messageEn,
        instance,
        code,
        message_en: messageEn,
        message_kn:
          status === HttpStatus.BAD_REQUEST
            ? 'ಅಮಾನ್ಯ ವಿನಂತಿ ದತ್ತಾಂಶ'
            : status === HttpStatus.FORBIDDEN
              ? 'ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ'
              : status === HttpStatus.CONFLICT
                ? 'ಸ್ಥಿತಿ ಸಂಘರ್ಷ ದೋಷ'
                : 'ವಿನಂತಿಯನ್ನು ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
        fieldErrors,
        requestId,
      };
      res.status(status).type('application/problem+json').json(payload);
      return;
    }

    const payload: Rfc7807ProblemEnvelope = {
      type: 'https://api.shivamogga.gov.in/errors/internal_server_error',
      title: 'INTERNAL_SERVER_ERROR',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'An unexpected server error occurred',
      instance,
      code: 'INTERNAL_SERVER_ERROR',
      message_en: 'An unexpected server error occurred',
      message_kn: 'ಅನಿರೀಕ್ಷಿತ ಸರ್ವರ್ ದೋಷ ಸಂಭವಿಸಿದೆ',
      fieldErrors: [],
      requestId,
    };
    res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .type('application/problem+json')
      .json(payload);
  }
}
