export interface EnvironmentVariables {
  PORT: number;
  WEB_ORIGIN: string;
  DATABASE_URL: string;
  JWT_SECRET: string;
  INTERNAL_API_KEY: string;
  EVENT_IMAGES_PATH: string;
  VENUE_MAPS_PATH: string;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const result = {
    PORT: readNumber(config.PORT, 3002),
    WEB_ORIGIN: readString(config.WEB_ORIGIN, 'http://localhost:5173'),
    DATABASE_URL: readString(config.DATABASE_URL),
    JWT_SECRET: readString(config.JWT_SECRET),
    INTERNAL_API_KEY: readString(config.INTERNAL_API_KEY),
    EVENT_IMAGES_PATH: readString(
      config.EVENT_IMAGES_PATH,
      '../../storage/event-images',
    ),
    VENUE_MAPS_PATH: readString(
      config.VENUE_MAPS_PATH,
      '../../storage/venue-maps',
    ),
  };

  if (!result.DATABASE_URL.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL debe ser una URL válida de PostgreSQL.');
  }
  if (result.JWT_SECRET.length < 24 || result.INTERNAL_API_KEY.length < 24) {
    throw new Error(
      'JWT_SECRET e INTERNAL_API_KEY deben tener al menos 24 caracteres.',
    );
  }
  return result;
}

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  const parsed =
    typeof value === 'string' || typeof value === 'number'
      ? Number(value)
      : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}
