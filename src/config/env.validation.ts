import { plainToInstance } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/**
 * The environment variables the app needs. If one is missing or invalid,
 * the app refuses to start with a clear message instead of failing later.
 */
class EnvironmentVariables {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  // A short secret makes tokens easy to forge, so require at least 32 chars.
  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  // How long an access token is valid, in seconds (default: 1 hour).
  @IsOptional()
  @IsInt()
  @Min(60)
  JWT_EXPIRES_IN?: number;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  // enableImplicitConversion turns the string "3000" into the number 3000.
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });

  if (errors.length > 0) {
    const messages = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .join('; ');
    throw new Error(`Invalid environment variables: ${messages}`);
  }
  return validated;
}
