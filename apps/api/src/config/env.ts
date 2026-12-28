/** Validates required environment variables at boot so misconfiguration fails fast. */
export function validateEnv(config: Record<string, unknown>) {
  const errors: string[] = [];
  const dbUrl = String(config.DATABASE_URL ?? '');
  if (!dbUrl.startsWith('mysql://')) errors.push('DATABASE_URL must be a mysql:// connection string');
  const secret = String(config.JWT_SECRET ?? '');
  if (secret.length < 32) errors.push('JWT_SECRET must be at least 32 characters');
  if (config.NODE_ENV === 'production' && secret.startsWith('change-me')) {
    errors.push('JWT_SECRET still uses the example value');
  }
  if (errors.length) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }
  return config;
}
