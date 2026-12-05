import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import {
  DuplicateSectorError,
  EventNotEditableError,
  EventNotFoundError,
  EventNotPublishableError,
  ReservationConflictError,
  ReservationNotFoundError,
  SectorNotFoundError,
  SoldOutError,
} from '../../application/errors/events.errors';

type EventsError =
  | DuplicateSectorError
  | EventNotEditableError
  | EventNotFoundError
  | EventNotPublishableError
  | ReservationConflictError
  | ReservationNotFoundError
  | SectorNotFoundError
  | SoldOutError;

@Catch(
  DuplicateSectorError,
  EventNotEditableError,
  EventNotFoundError,
  EventNotPublishableError,
  ReservationConflictError,
  ReservationNotFoundError,
  SectorNotFoundError,
  SoldOutError,
)
export class EventsExceptionFilter implements ExceptionFilter<EventsError> {
  catch(exception: EventsError, host: ArgumentsHost): void {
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

  private describe(error: EventsError): { statusCode: number; code: string } {
    if (
      error instanceof EventNotFoundError ||
      error instanceof SectorNotFoundError
    ) {
      return { statusCode: HttpStatus.NOT_FOUND, code: 'RESOURCE_NOT_FOUND' };
    }
    if (error instanceof EventNotPublishableError) {
      return {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        code: 'EVENT_NOT_PUBLISHABLE',
      };
    }
    if (error instanceof SoldOutError) {
      return { statusCode: HttpStatus.CONFLICT, code: 'SOLD_OUT' };
    }
    if (error instanceof ReservationNotFoundError) {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        code: 'RESERVATION_NOT_FOUND',
      };
    }
    if (error instanceof ReservationConflictError) {
      return { statusCode: HttpStatus.CONFLICT, code: 'IDEMPOTENCY_CONFLICT' };
    }
    if (error instanceof DuplicateSectorError) {
      return { statusCode: HttpStatus.CONFLICT, code: 'DUPLICATE_SECTOR' };
    }
    return { statusCode: HttpStatus.CONFLICT, code: 'EVENT_NOT_EDITABLE' };
  }
}
