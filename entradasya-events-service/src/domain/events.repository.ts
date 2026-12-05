import { Event, Sector } from './event';

export const EVENTS_REPOSITORY = Symbol('EVENTS_REPOSITORY');

export interface CreateEventData {
  organizerId: string;
  name: string;
  description: string;
  startsAt: Date;
  venueName: string;
  venueAddress: string;
  city: string;
  coverImagePath?: string;
  sectorMapPath?: string;
}

export type UpdateEventData = Partial<Omit<CreateEventData, 'organizerId'>>;

export interface CreateSectorData {
  eventId: string;
  name: string;
  description: string;
  price: number;
  capacity: number;
}

export interface CapacityInput {
  orderId: string;
  eventId: string;
  sectorId: string;
  quantity: number;
}

export interface CapacityReservation {
  orderId: string;
  eventId: string;
  sectorId: string;
  quantity: number;
  unitPrice: number;
  currency: string;
  availableCapacity: number;
}

export interface EventsRepository {
  createEvent(data: CreateEventData): Promise<Event>;
  updateEvent(
    id: string,
    organizerId: string,
    data: UpdateEventData,
  ): Promise<Event | null>;
  updateMedia(
    id: string,
    organizerId: string,
    media: { coverImagePath?: string; sectorMapPath?: string },
  ): Promise<Event | null>;
  findOwnedEvent(id: string, organizerId: string): Promise<Event | null>;
  findEventById(id: string): Promise<Event | null>;
  listOrganizerEvents(organizerId: string): Promise<Event[]>;
  listPublishedEvents(): Promise<Event[]>;
  findPublishedEvent(id: string): Promise<Event | null>;
  addSector(data: CreateSectorData): Promise<Sector>;
  publishEvent(id: string, organizerId: string): Promise<Event | null>;
  cancelEvent(id: string, organizerId: string): Promise<Event | null>;
  reserveCapacity(input: CapacityInput): Promise<CapacityReservation>;
  releaseCapacity(input: CapacityInput): Promise<{ released: boolean }>;
}
