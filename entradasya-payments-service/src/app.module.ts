import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { PaymentsService } from './application/payments.service';
import { PAYMENTS_REPOSITORY } from './domain/payments.repository';
import { validateEnvironment } from './infrastructure/config/environment';
import { PrismaPaymentsRepository } from './infrastructure/database/prisma-payments.repository';
import { PrismaService } from './infrastructure/database/prisma.service';
import { InternalApiKeyGuard } from './presentation/http/auth/internal-api-key.guard';
import { HealthController } from './presentation/http/health.controller';
import { InternalPaymentsController } from './presentation/http/internal-payments.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
  ],
  controllers: [InternalPaymentsController, HealthController],
  providers: [
    PaymentsService,
    PrismaService,
    PrismaPaymentsRepository,
    InternalApiKeyGuard,
    { provide: PAYMENTS_REPOSITORY, useExisting: PrismaPaymentsRepository },
  ],
})
export class AppModule {}
