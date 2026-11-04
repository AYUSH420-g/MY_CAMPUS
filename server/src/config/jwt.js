const DEV_FALLBACK_SECRET = 'campuscircle_dev_only_secret_change_in_prod';

/**
 * Resolve the JWT signing secret.
 * In production, JWT_SECRET must be explicitly provided via environment variables.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable must be set (min 16 chars) in production.');
  }

  return secret || DEV_FALLBACK_SECRET;
}
