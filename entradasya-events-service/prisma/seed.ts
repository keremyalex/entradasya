import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { EventStatus, PrismaClient } from '../src/generated/prisma/client';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL es obligatoria para ejecutar el seed.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

interface SeedManifest {
  organizerId?: string;
}

const day = 24 * 60 * 60 * 1000;
const fromNow = (days: number, hour: number) => {
  const date = new Date(Date.now() + days * day);
  date.setHours(hour, 0, 0, 0);
  return date;
};

const demoEvents = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    name: 'Noche Andina 2027',
    description:
      'Una noche de música boliviana contemporánea con artistas invitados y una puesta en escena para toda la familia.',
    startsAt: fromNow(30, 20),
    venueName: 'Teatro al Aire Libre',
    venueAddress: 'Av. del Poeta, La Paz',
    city: 'La Paz',
    coverImagePath: '/media/event-images/noche-andina.jpeg',
    status: EventStatus.PUBLISHED,
    sectors: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        name: 'VIP',
        description: 'Zona frontal con acceso preferente.',
        price: '280.00',
        capacity: 120,
      },
      {
        id: '20000000-0000-4000-8000-000000000002',
        name: 'Preferencia',
        description: 'Sector central con excelente visibilidad.',
        price: '180.00',
        capacity: 300,
      },
      {
        id: '20000000-0000-4000-8000-000000000003',
        name: 'General',
        description: 'Acceso general por orden de llegada.',
        price: '90.00',
        capacity: 700,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    name: 'Festival Urbano Santa Cruz',
    description:
      'Festival de música urbana con escenario principal, gastronomía y experiencias para compartir con amigos.',
    startsAt: fromNow(60, 18),
    venueName: 'Fexpocruz',
    venueAddress: 'Av. Roca y Coronado, Santa Cruz de la Sierra',
    city: 'Santa Cruz',
    coverImagePath: '/media/event-images/festival-urbano.jpeg',
    status: EventStatus.PUBLISHED,
    sectors: [
      {
        id: '20000000-0000-4000-8000-000000000004',
        name: 'Fan Zone',
        description: 'Área cercana al escenario principal.',
        price: '240.00',
        capacity: 400,
      },
      {
        id: '20000000-0000-4000-8000-000000000005',
        name: 'General',
        description: 'Área general del festival.',
        price: '120.00',
        capacity: 1500,
      },
    ],
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    name: 'Experiencia Sinfónica Cochabamba',
    description: 'Evento demostrativo.',
    startsAt: fromNow(90, 19),
    venueName: 'Centro de Convenciones El Portal',
    venueAddress: 'Av. América Oeste, Cochabamba',
    city: 'Cochabamba',
    coverImagePath: '/media/event-images/experiencia-sinfonica.jpeg',
    status: EventStatus.DRAFT,
    sectors: [
      {
        id: '20000000-0000-4000-8000-000000000006',
        name: 'Platino',
        description: 'Butacas de platino sin numeración.',
        price: '150.00',
        capacity: 350,
      },
    ],
  },
] as const;

async function main() {
  const manifestPath = resolve(process.cwd(), '../../storage/demo-seed.json');
  let manifest: SeedManifest;

  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as SeedManifest;
  } catch {
    throw new Error(
      'No se encontró storage/demo-seed.json. Ejecuta primero pnpm db:auth:seed.',
    );
  }

  if (!manifest.organizerId) {
    throw new Error('El manifiesto del seed no contiene organizerId.');
  }
  const organizerId = manifest.organizerId;
  const eventImagesPath = resolve(process.cwd(), '../../storage/event-images');
  const seedImagesPath = resolve(process.cwd(), 'prisma/assets/event-covers');
  await mkdir(eventImagesPath, { recursive: true });
  await Promise.all(
    [
      'noche-andina.jpeg',
      'festival-urbano.jpeg',
      'experiencia-sinfonica.jpeg',
    ].map((filename) =>
      copyFile(
        resolve(seedImagesPath, filename),
        resolve(eventImagesPath, filename),
      ),
    ),
  );

  await prisma.$transaction(async (transaction) => {
    for (const event of demoEvents) {
      await transaction.event.upsert({
        where: { id: event.id },
        update: {
          organizerId,
          name: event.name,
          description: event.description,
          startsAt: event.startsAt,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          city: event.city,
          coverImagePath: event.coverImagePath,
          status: event.status,
        },
        create: {
          id: event.id,
          organizerId,
          name: event.name,
          description: event.description,
          startsAt: event.startsAt,
          venueName: event.venueName,
          venueAddress: event.venueAddress,
          city: event.city,
          coverImagePath: event.coverImagePath,
          status: event.status,
        },
      });

      for (const sector of event.sectors) {
        const current = await transaction.sector.findUnique({
          where: { id: sector.id },
          select: { capacity: true, availableCapacity: true },
        });
        const sold = current
          ? Math.max(0, current.capacity - current.availableCapacity)
          : 0;
        const availableCapacity = Math.max(0, sector.capacity - sold);

        await transaction.sector.upsert({
          where: { id: sector.id },
          update: {
            eventId: event.id,
            name: sector.name,
            description: sector.description,
            price: sector.price,
            capacity: sector.capacity,
            availableCapacity,
            currency: 'BOB',
            active: true,
          },
          create: {
            id: sector.id,
            eventId: event.id,
            name: sector.name,
            description: sector.description,
            price: sector.price,
            capacity: sector.capacity,
            availableCapacity: sector.capacity,
            currency: 'BOB',
          },
        });
      }
    }
  });

  console.info(
    `Seed de eventos listo: ${demoEvents.length} eventos y ${demoEvents.reduce((total, event) => total + event.sectors.length, 0)} sectores.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
