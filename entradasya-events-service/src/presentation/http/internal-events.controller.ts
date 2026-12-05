import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { EventsService } from '../../application/events.service';
import { InternalApiKeyGuard } from './auth/internal-api-key.guard';

@Controller('internal/events')
@UseGuards(InternalApiKeyGuard)
export class InternalEventsController {
  constructor(private readonly events: EventsService) {}

  @Get(':eventId/ownership/:organizerId')
  async verifyOwnership(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('organizerId', ParseUUIDPipe) organizerId: string,
  ) {
    if (!(await this.events.isOwnedBy(eventId, organizerId))) {
      throw new NotFoundException();
    }
    return { owned: true };
  }

  @Get(':eventId/ticket-metadata/:sectorId')
  ticketMetadata(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Param('sectorId', ParseUUIDPipe) sectorId: string,
  ) {
    return this.events.getTicketMetadata(eventId, sectorId);
  }
}
