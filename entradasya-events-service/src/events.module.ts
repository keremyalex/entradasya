import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { EventsService } from './application/events.service';
import { EVENTS_REPOSITORY } from './domain/events.repository';
import { PrismaEventsRepository } from './infrastructure/database/prisma-events.repository';
import { PrismaService } from './infrastructure/database/prisma.service';
import { InternalApiKeyGuard } from './presentation/http/auth/internal-api-key.guard';
import { JwtAuthGuard } from './presentation/http/auth/jwt-auth.guard';
import { JwtStrategy } from './presentation/http/auth/jwt.strategy';
import { OrganizerGuard } from './presentation/http/auth/organizer.guard';
import { HealthController } from './presentation/http/health.controller';
import { InternalCapacityController } from './presentation/http/internal-capacity.controller';
import { InternalEventsController } from './presentation/http/internal-events.controller';
import { MediaController } from './presentation/http/media.controller';
import { OrganizerEventsController } from './presentation/http/organizer-events.controller';
import { PublicEventsController } from './presentation/http/public-events.controller';

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [
    PublicEventsController,
    OrganizerEventsController,
    InternalCapacityController,
    InternalEventsController,
    MediaController,
    HealthController,
  ],
  providers: [
    PrismaService,
    EventsService,
    JwtStrategy,
    JwtAuthGuard,
    OrganizerGuard,
    InternalApiKeyGuard,
    { provide: EVENTS_REPOSITORY, useClass: PrismaEventsRepository },
  ],
})
export class EventsModule {}
