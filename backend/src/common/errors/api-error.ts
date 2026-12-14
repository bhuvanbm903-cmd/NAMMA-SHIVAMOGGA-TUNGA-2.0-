import { HttpException, HttpStatus } from '@nestjs/common';

export interface FieldErrorItem {
  field: string;
  message: string;
}

export interface ApiErrorEnvelope {
  code: string;
  message_en: string;
  message_kn: string;
  fieldErrors: FieldErrorItem[];
  requestId: string;
}

export class BilingualHttpException extends HttpException {
  constructor(
    status: HttpStatus,
    public readonly errorCode: string,
    public readonly messageEn: string,
    public readonly messageKn: string,
    public readonly fieldErrors: FieldErrorItem[] = [],
  ) {
    super(
      {
        code: errorCode,
        message_en: messageEn,
        message_kn: messageKn,
        fieldErrors,
      },
      status,
    );
    this.message = messageEn;
  }
}
