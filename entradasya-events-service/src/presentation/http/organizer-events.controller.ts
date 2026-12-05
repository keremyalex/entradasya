import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';

import { EventsService } from '../../application/events.service';
import type { AuthUser } from './auth/auth-user';
import { CurrentUser } from './auth/current-user.decorator';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { OrganizerGuard } from './auth/organizer.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateSectorDto } from './dto/create-sector.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { eventUploadOptions } from './upload/event-upload.options';

type EventFiles = {
  cover?: Express.Multer.File[];
  sectorMap?: Express.Multer.File[];
};

@Controller('organizer/events')
@UseGuards(JwtAuthGuard, OrganizerGuard)
export class OrganizerEventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() input: CreateEventDto) {
    return this.events.createEvent({
      ...input,
      organizerId: user.sub,
      startsAt: new Date(input.startsAt),
    });
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.events.listOrganizerEvents(user.sub);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() input: UpdateEventDto,
  ) {
    const { startsAt, ...changes } = input;
    return this.events.updateEvent(id, user.sub, {
      ...changes,
      ...(startsAt ? { startsAt: new Date(startsAt) } : {}),
    });
  }

  @Post(':id/images')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'cover', maxCount: 1 },
        { name: 'sectorMap', maxCount: 1 },
      ],
      eventUploadOptions,
    ),
  )
  uploadImages(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @UploadedFiles() files: EventFiles,
  ) {
    const cover = files.cover?.[0];
    const sectorMap = files.sectorMap?.[0];
    if (!cover && !sectorMap)
      throw new BadRequestException('Debes enviar al menos una imagen.');

    return this.events.updateMedia(id, user.sub, {
      ...(cover
        ? { coverImagePath: `/media/event-images/${cover.filename}` }
        : {}),
      ...(sectorMap
        ? { sectorMapPath: `/media/venue-maps/${sectorMap.filename}` }
        : {}),
    });
  }

  @Post(':id/sectors')
  addSector(
    @Param('id', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: AuthUser,
    @Body() input: CreateSectorDto,
  ) {
    return this.events.addSector({ ...input, eventId }, user.sub);
  }

  @Post(':id/publish')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.publishEvent(id, user.sub);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.events.cancelEvent(id, user.sub);
  }
}
