import { Event, EventStatus } from '../domain/event';
import { EventsRepository } from '../domain/events.repository';
import {
  EventNotEditableError,
  EventNotPublishableError,
} from './errors/events.errors';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const organizerId = '08742675-1110-423e-8f1a-f8255f180d78';
  const eventId = '35fa3f30-18c4-477c-b3a7-7bd1821c7f46';
  const draftEvent: Event = {
    id: eventId,
    organizerId,
    name: 'Concierto de prueba',
    description: 'Descripción suficientemente extensa.',
    startsAt: new Date('2030-12-10T20:00:00Z'),
    venueName: 'Teatro Central',
    venueAddress: 'Avenida Principal 123',
    city: 'La Paz',
    coverImagePath: '/media/event-images/cover.jpg',
    sectorMapPath: null,
    status: EventStatus.DRAFT,
    sectors: [
      {
        id: 'be05bb6c-0cb2-46c5-85e9-48a256ce1ea2',
        eventId,
        name: 'General',
        description: 'Ubicación libre dentro del sector.',
        price: 100,
        currency: 'BOB',
        capacity: 100,
        availableCapacity: 100,
        active: true,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  let repository: jest.Mocked<EventsRepository>;
  let service: EventsService;

  beforeEach(() => {
    repository = {
      createEvent: jest.fn(),
      updateEvent: jest.fn(),
      updateMedia: jest.fn(),
      findOwnedEvent: jest.fn(),
      findEventById: jest.fn(),
      listOrganizerEvents: jest.fn(),
      listPublishedEvents: jest.fn(),
      findPublishedEvent: jest.fn(),
      addSector: jest.fn(),
      publishEvent: jest.fn(),
      cancelEvent: jest.fn(),
      reserveCapacity: jest.fn(),
      releaseCapacity: jest.fn(),
    };
    service = new EventsService(repository);
  });

  it('publishes a valid draft event', async () => {
    repository.findOwnedEvent.mockResolvedValue(draftEvent);
    repository.publishEvent.mockResolvedValue({
      ...draftEvent,
      status: EventStatus.PUBLISHED,
    });

    const result = await service.publishEvent(eventId, organizerId);

    expect(result.status).toBe(EventStatus.PUBLISHED);
    expect(repository.publishEvent.mock.calls).toHaveLength(1);
  });

  it('requires at least one active sector before publishing', async () => {
    repository.findOwnedEvent.mockResolvedValue({ ...draftEvent, sectors: [] });

    await expect(
      service.publishEvent(eventId, organizerId),
    ).rejects.toBeInstanceOf(EventNotPublishableError);
  });

  it('does not allow sectors to be added after publication', async () => {
    repository.findOwnedEvent.mockResolvedValue({
      ...draftEvent,
      status: EventStatus.PUBLISHED,
    });

    await expect(
      service.addSector(
        {
          eventId,
          name: 'VIP',
          description: 'Ubicación libre dentro del sector.',
          price: 250,
          capacity: 30,
        },
        organizerId,
      ),
    ).rejects.toBeInstanceOf(EventNotEditableError);
  });

  it('delegates an idempotent capacity reservation to the repository', async () => {
    const input = {
      orderId: 'dd9fe30e-faf3-461f-ad6e-0745e9b51398',
      eventId,
      sectorId: draftEvent.sectors[0].id,
      quantity: 2,
    };
    repository.reserveCapacity.mockResolvedValue({
      ...input,
      unitPrice: 100,
      currency: 'BOB',
      availableCapacity: 98,
    });

    const result = await service.reserveCapacity(input);

    expect(result.availableCapacity).toBe(98);
    expect(repository.reserveCapacity.mock.calls[0]?.[0]).toEqual(input);
  });
});
