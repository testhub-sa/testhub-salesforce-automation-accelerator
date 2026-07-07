import { Environment } from './environment.interface';

/**
 * `dev` is kept as a local-only convenience environment (existing test commands
 * and .env.dev depend on it). `qa`, `uat`, and `preprod` are the environments
 * named in the framework's execution requirements.
 */
const SUPPORTED_ENVIRONMENTS: readonly Environment[] = ['dev', 'qa', 'uat', 'preprod'];

/**
 * Resolves and validates the active environment from `process.env['ENV']`
 * (or an explicit override). Throws a clear error on an unsupported value
 * instead of silently falling through to a missing `.env.<value>` file.
 */
export function resolveEnvironment(raw: string | undefined = process.env['ENV']): Environment {
  const value = (raw ?? 'dev').toLowerCase().trim();

  if (!(SUPPORTED_ENVIRONMENTS as readonly string[]).includes(value)) {
    throw new Error(
      `Unsupported ENV "${value}". Supported environments: ${SUPPORTED_ENVIRONMENTS.join(', ')}.`
    );
  }

  return value as Environment;
}
