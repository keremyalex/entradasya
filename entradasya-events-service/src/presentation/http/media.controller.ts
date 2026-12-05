import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { basename, resolve } from 'node:path';

@Controller('media')
export class MediaController {
  @Get('event-images/:filename')
  eventImage(
    @Param('filename') filename: string,
    @Res() response: Response,
  ): void {
    this.send(
      response,
      filename,
      process.env.EVENT_IMAGES_PATH ?? '../../storage/event-images',
    );
  }

  @Get('venue-maps/:filename')
  venueMap(
    @Param('filename') filename: string,
    @Res() response: Response,
  ): void {
    this.send(
      response,
      filename,
      process.env.VENUE_MAPS_PATH ?? '../../storage/venue-maps',
    );
  }

  private send(
    response: Response,
    filename: string,
    configuredPath: string,
  ): void {
    if (
      filename !== basename(filename) ||
      !/^[a-z0-9][a-z0-9_-]{0,127}\.(jpg|jpeg|png|webp)$/i.test(filename)
    ) {
      throw new BadRequestException('Nombre de archivo inválido.');
    }
    response.sendFile(filename, {
      root: resolve(process.cwd(), configuredPath),
    });
  }
}
