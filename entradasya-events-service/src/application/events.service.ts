import { Inject, Injectable } from '@nestjs/common';

import { Event, EventStatus, Sector } from '../domain/event';
import {
  CapacityInput,
  CapacityReservation,
  CreateEventData,
  CreateSectorData,
  EVENTS_REPOSITORY,
  UpdateEventData,
} from '../domain/events.repository';
import type { EventsRepository } from '../domain/events.repository';
import {
  EventNotEditableError,
  EventNotFoundError,
  EventNotPublishableError,
} from './errors/events.errors';

@Injectable()
export class EventsService {
  constructor(
    @Inject(EVENTS_REPOSITORY) private readonly events: EventsRepository,
  ) {}

  createEvent(data: CreateEventData): Promise<Event> {
    return this.events.createEvent(this.cleanEventData(data));
  }

  async updateEvent(
    id: string,
    organizerId: string,
    data: UpdateEventData,
  ): Promise<Event> {
    const event = await this.requireOwnedEvent(id, organizerId);
    this.requireDraft(event);
    const updated = await this.events.updateEvent(
      id,
      organizerId,
      this.cleanEventData(data),
    );
    if (!updated) throw new EventNotFoundError();
    return updated;
  }

  async updateMedia(
    id: string,
    organizerId: string,
    media: { coverImagePath?: string; sectorMapPath?: string },
  ): Promise<Event> {
    const event = await this.requireOwnedEvent(id, organizerId);
    this.requireDraft(event);
    const updated = await this.events.updateMedia(id, organizerId, media);
    if (!updated) throw new EventNotFoundError();
    return updated;
  }

  listPublishedEvents(): Promise<Event[]> {
    return this.events.listPublishedEvents();
  }

  async getPublishedEvent(id: string): Promise<Event> {
    const event = await this.events.findPublishedEvent(id);
    if (!event) throw new EventNotFoundError();
    return event;
  }

  listOrganizerEvents(organizerId: string): Promise<Event[]> {
    return this.events.listOrganizerEvents(organizerId);
  }

  async addSector(
    data: CreateSectorData,
    organizerId: string,
  ): Promise<Sector> {
    const event = await this.requireOwnedEvent(data.eventId, organizerId);
    this.requireDraft(event);
    return this.events.addSector({
      ...data,
      name: data.name.trim(),
      description: data.description.trim(),
    });
  }

  async publishEvent(id: string, organizerId: string): Promise<Event> {
    const event = await this.requireOwnedEvent(id, organizerId);
    this.requireDraft(event);

    if (event.startsAt <= new Date()) {
      throw new EventNotPublishableError(
        'La fecha del evento debe estar en el futuro.',
      );
    }
    if (!event.coverImagePath) {
      throw new EventNotPublishableError(
        'El evento necesita una imagen promocional.',
      );
    }
    if (!event.sectors.some((sector) => sector.active)) {
      throw new EventNotPublishableError(
        'El evento necesita al menos un sector activo.',
      );
    }

    const published = await this.events.publishEvent(id, organizerId);
    if (!published) throw new EventNotFoundError();
    return published;
  }

  async cancelEvent(id: string, organizerId: string): Promise<Event> {
    await this.requireOwnedEvent(id, organizerId);
    const cancelled = await this.events.cancelEvent(id, organizerId);
    if (!cancelled) throw new EventNotFoundError();
    return cancelled;
  }

  reserveCapacity(input: CapacityInput): Promise<CapacityReservation> {
    return this.events.reserveCapacity(input);
  }

  releaseCapacity(input: CapacityInput): Promise<{ released: boolean }> {
    return this.events.releaseCapacity(input);
  }

  async isOwnedBy(id: string, organizerId: string): Promise<boolean> {
    return (await this.events.findOwnedEvent(id, organizerId)) !== null;
  }

  async getTicketMetadata(id: string, sectorId: string) {
    const event = await this.events.findEventById(id);
    if (!event) throw new EventNotFoundError();
    const sector = event.sectors.find((item) => item.id === sectorId);
    if (!sector) throw new EventNotFoundError();
    return {
      eventName: event.name,
      startsAt: event.startsAt,
      venueName: event.venueName,
      venueAddress: event.venueAddress,
      sectorName: sector.name,
    };
  }

  private async requireOwnedEvent(
    id: string,
    organizerId: string,
  ): Promise<Event> {
    const event = await this.events.findOwnedEvent(id, organizerId);
    if (!event) throw new EventNotFoundError();
    return event;
  }

  private requireDraft(event: Event): void {
    if (event.status !== EventStatus.DRAFT) throw new EventNotEditableError();
  }

  private cleanEventData<T extends CreateEventData | UpdateEventData>(
    data: T,
  ): T {
    return {
      ...data,
      ...(data.name ? { name: data.name.trim() } : {}),
      ...(data.description ? { description: data.description.trim() } : {}),
      ...(data.venueName ? { venueName: data.venueName.trim() } : {}),
      ...(data.venueAddress ? { venueAddress: data.venueAddress.trim() } : {}),
      ...(data.city ? { city: data.city.trim() } : {}),
    };
  }
}
