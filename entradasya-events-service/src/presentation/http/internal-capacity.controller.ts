import { Body, Controller, Post, UseGuards } from '@nestjs/common';

import { EventsService } from '../../application/events.service';
import { InternalApiKeyGuard } from './auth/internal-api-key.guard';
import { CapacityDto } from './dto/capacity.dto';

@Controller('internal/capacity')
@UseGuards(InternalApiKeyGuard)
export class InternalCapacityController {
  constructor(private readonly events: EventsService) {}

  @Post('reservations')
  reserve(@Body() input: CapacityDto) {
    return this.events.reserveCapacity(input);
  }

  @Post('releases')
  release(@Body() input: CapacityDto) {
    return this.events.releaseCapacity(input);
  }
}
