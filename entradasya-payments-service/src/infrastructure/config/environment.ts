export interface EnvironmentVariables {
  PORT: number;
  DATABASE_URL: string;
  INTERNAL_API_KEY: string;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const result = {
    PORT: readNumber(config.PORT, 3004),
    DATABASE_URL: readString(config.DATABASE_URL),
    INTERNAL_API_KEY: readString(config.INTERNAL_API_KEY),
  };
  if (!result.DATABASE_URL.startsWith('postgresql://')) {
    throw new Error('DATABASE_URL debe ser una URL válida de PostgreSQL.');
  }
  if (result.INTERNAL_API_KEY.length < 24) {
    throw new Error('INTERNAL_API_KEY debe tener al menos 24 caracteres.');
  }
  return result;
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function readNumber(value: unknown, fallback: number): number {
  const parsed =
    typeof value === 'string' || typeof value === 'number'
      ? Number(value)
      : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}
