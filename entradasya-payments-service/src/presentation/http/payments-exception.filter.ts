import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import {
  InvalidPaymentDataError,
  PaymentConflictError,
  PaymentNotFoundError,
} from '../../application/errors/payments.errors';

type PaymentsError =
  InvalidPaymentDataError | PaymentConflictError | PaymentNotFoundError;

@Catch(InvalidPaymentDataError, PaymentConflictError, PaymentNotFoundError)
export class PaymentsExceptionFilter implements ExceptionFilter<PaymentsError> {
  catch(exception: PaymentsError, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const result = this.describe(exception);
    response.status(result.statusCode).json({
      ...result,
      message: exception.message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private describe(error: PaymentsError): { statusCode: number; code: string } {
    if (error instanceof PaymentNotFoundError) {
      return { statusCode: HttpStatus.NOT_FOUND, code: 'PAYMENT_NOT_FOUND' };
    }
    if (error instanceof PaymentConflictError) {
      return { statusCode: HttpStatus.CONFLICT, code: 'IDEMPOTENCY_CONFLICT' };
    }
    return {
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      code: 'INVALID_PAYMENT_DATA',
    };
  }
}
