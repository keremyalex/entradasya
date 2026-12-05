import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';

import { EventsService } from '../../application/events.service';

@Controller('events')
export class PublicEventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  list() {
    return this.events.listPublishedEvents();
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.events.getPublishedEvent(id);
  }
}
