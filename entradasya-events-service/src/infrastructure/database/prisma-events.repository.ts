import { Injectable } from '@nestjs/common';

import { Event, EventStatus, Sector } from '../../domain/event';
import {
  CapacityInput,
  CapacityReservation,
  CreateEventData,
  CreateSectorData,
  EventsRepository,
  UpdateEventData,
} from '../../domain/events.repository';
import {
  ReservationConflictError,
  ReservationNotFoundError,
  DuplicateSectorError,
  SectorNotFoundError,
  SoldOutError,
} from '../../application/errors/events.errors';
import {
  CapacityOperationType,
  Event as PrismaEvent,
  Prisma,
  Sector as PrismaSector,
} from '../../generated/prisma/client';
import { PrismaService } from './prisma.service';

type EventWithSectors = PrismaEvent & { sectors: PrismaSector[] };

@Injectable()
export class PrismaEventsRepository implements EventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createEvent(data: CreateEventData): Promise<Event> {
    const event = await this.prisma.event.create({
      data,
      include: { sectors: true },
    });
    return this.toEvent(event);
  }

  async updateEvent(
    id: string,
    organizerId: string,
    data: UpdateEventData,
  ): Promise<Event | null> {
    const exists = await this.prisma.event.findFirst({
      where: { id, organizerId },
    });
    if (!exists) return null;
    const event = await this.prisma.event.update({
      where: { id },
      data,
      include: { sectors: { orderBy: { createdAt: 'asc' } } },
    });
    return this.toEvent(event);
  }

  async updateMedia(
    id: string,
    organizerId: string,
    media: { coverImagePath?: string; sectorMapPath?: string },
  ): Promise<Event | null> {
    return this.updateEvent(id, organizerId, media);
  }

  async findOwnedEvent(id: string, organizerId: string): Promise<Event | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, organizerId },
      include: { sectors: { orderBy: { createdAt: 'asc' } } },
    });
    return event ? this.toEvent(event) : null;
  }

  async findEventById(id: string): Promise<Event | null> {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: { sectors: { orderBy: { createdAt: 'asc' } } },
    });
    return event ? this.toEvent(event) : null;
  }

  async listOrganizerEvents(organizerId: string): Promise<Event[]> {
    const events = await this.prisma.event.findMany({
      where: { organizerId },
      include: { sectors: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return events.map((event) => this.toEvent(event));
  }

  async listPublishedEvents(): Promise<Event[]> {
    const events = await this.prisma.event.findMany({
      where: { status: 'PUBLISHED', startsAt: { gte: new Date() } },
      include: {
        sectors: { where: { active: true }, orderBy: { price: 'asc' } },
      },
      orderBy: { startsAt: 'asc' },
    });
    return events.map((event) => this.toEvent(event));
  }

  async findPublishedEvent(id: string): Promise<Event | null> {
    const event = await this.prisma.event.findFirst({
      where: { id, status: 'PUBLISHED' },
      include: {
        sectors: { where: { active: true }, orderBy: { price: 'asc' } },
      },
    });
    return event ? this.toEvent(event) : null;
  }

  async addSector(data: CreateSectorData): Promise<Sector> {
    try {
      const sector = await this.prisma.sector.create({
        data: {
          ...data,
          currency: 'BOB',
          availableCapacity: data.capacity,
        },
      });
      return this.toSector(sector);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DuplicateSectorError();
      }
      throw error;
    }
  }

  async publishEvent(id: string, organizerId: string): Promise<Event | null> {
    return this.changeStatus(id, organizerId, 'PUBLISHED');
  }

  async cancelEvent(id: string, organizerId: string): Promise<Event | null> {
    return this.changeStatus(id, organizerId, 'CANCELLED');
  }

  async reserveCapacity(input: CapacityInput): Promise<CapacityReservation> {
    const existing = await this.findExistingReservation(input.orderId);
    if (existing) return this.validateExistingReservation(existing, input);

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const sector = await transaction.sector.findFirst({
          where: {
            id: input.sectorId,
            eventId: input.eventId,
            active: true,
            event: { status: 'PUBLISHED' },
          },
        });
        if (!sector) throw new SectorNotFoundError();

        const update = await transaction.sector.updateMany({
          where: {
            id: input.sectorId,
            availableCapacity: { gte: input.quantity },
          },
          data: { availableCapacity: { decrement: input.quantity } },
        });
        if (update.count !== 1) throw new SoldOutError();

        await transaction.capacityOperation.create({
          data: { ...input, type: CapacityOperationType.RESERVATION },
        });

        const updated = await transaction.sector.findUniqueOrThrow({
          where: { id: input.sectorId },
        });
        return this.reservationResponse(input, updated);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const duplicated = await this.findExistingReservation(input.orderId);
        if (duplicated)
          return this.validateExistingReservation(duplicated, input);
      }
      throw error;
    }
  }

  async releaseCapacity(input: CapacityInput): Promise<{ released: boolean }> {
    const existingRelease = await this.prisma.capacityOperation.findUnique({
      where: { orderId_type: { orderId: input.orderId, type: 'RELEASE' } },
    });
    if (existingRelease) return { released: true };

    const reservation = await this.prisma.capacityOperation.findUnique({
      where: { orderId_type: { orderId: input.orderId, type: 'RESERVATION' } },
    });
    if (!reservation) throw new ReservationNotFoundError();
    if (
      reservation.eventId !== input.eventId ||
      reservation.sectorId !== input.sectorId ||
      reservation.quantity !== input.quantity
    ) {
      throw new ReservationConflictError();
    }

    try {
      await this.prisma.$transaction([
        this.prisma.sector.update({
          where: { id: reservation.sectorId },
          data: { availableCapacity: { increment: reservation.quantity } },
        }),
        this.prisma.capacityOperation.create({
          data: {
            orderId: reservation.orderId,
            eventId: reservation.eventId,
            sectorId: reservation.sectorId,
            quantity: reservation.quantity,
            type: 'RELEASE',
          },
        }),
      ]);
      return { released: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return { released: true };
      }
      throw error;
    }
  }

  private async changeStatus(
    id: string,
    organizerId: string,
    status: 'PUBLISHED' | 'CANCELLED',
  ): Promise<Event | null> {
    const exists = await this.prisma.event.findFirst({
      where: { id, organizerId },
    });
    if (!exists) return null;
    const event = await this.prisma.event.update({
      where: { id },
      data: { status },
      include: { sectors: { orderBy: { createdAt: 'asc' } } },
    });
    return this.toEvent(event);
  }

  private findExistingReservation(orderId: string) {
    return this.prisma.capacityOperation.findUnique({
      where: { orderId_type: { orderId, type: 'RESERVATION' } },
      include: { sector: true },
    });
  }

  private validateExistingReservation(
    operation: Awaited<
      ReturnType<PrismaEventsRepository['findExistingReservation']>
    > & {},
    input: CapacityInput,
  ): CapacityReservation {
    if (
      operation.eventId !== input.eventId ||
      operation.sectorId !== input.sectorId ||
      operation.quantity !== input.quantity
    ) {
      throw new ReservationConflictError();
    }
    return this.reservationResponse(input, operation.sector);
  }

  private reservationResponse(
    input: CapacityInput,
    sector: PrismaSector,
  ): CapacityReservation {
    return {
      ...input,
      unitPrice: sector.price.toNumber(),
      currency: sector.currency,
      availableCapacity: sector.availableCapacity,
    };
  }

  private toEvent(event: EventWithSectors): Event {
    return {
      ...event,
      status: event.status as EventStatus,
      sectors: event.sectors.map((sector) => this.toSector(sector)),
    };
  }

  private toSector(sector: PrismaSector): Sector {
    return { ...sector, price: sector.price.toNumber() };
  }
}
