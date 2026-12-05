export enum EventStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CANCELLED = 'CANCELLED',
}

export interface Sector {
  id: string;
  eventId: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  capacity: number;
  availableCapacity: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Event {
  id: string;
  organizerId: string;
  name: string;
  description: string;
  startsAt: Date;
  venueName: string;
  venueAddress: string;
  city: string;
  coverImagePath: string | null;
  sectorMapPath: string | null;
  status: EventStatus;
  sectors: Sector[];
  createdAt: Date;
  updatedAt: Date;
}
