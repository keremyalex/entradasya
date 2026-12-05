import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '../../infrastructure/database/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  live() {
    return { service: 'payments-service', status: 'ok' };
  }

  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { service: 'payments-service', status: 'ready' };
    } catch {
      throw new ServiceUnavailableException({
        service: 'payments-service',
        status: 'not-ready',
      });
    }
  }
}
