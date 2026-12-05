import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';

import { EventsModule } from './events.module';
import { validateEnvironment } from './infrastructure/config/environment';
import { EventsExceptionFilter } from './presentation/http/events-exception.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnvironment,
    }),
    EventsModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: EventsExceptionFilter }],
})
export class AppModule {}
