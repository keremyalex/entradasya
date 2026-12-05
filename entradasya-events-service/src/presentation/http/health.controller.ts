import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '../../infrastructure/database/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  live() {
    return {
      status: 'ok',
      service: 'events-service',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { ...this.live(), database: 'up' };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        service: 'events-service',
        database: 'down',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
