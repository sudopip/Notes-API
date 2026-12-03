// Nest normally loads this for us; this test runs the plain function without Nest.
import 'reflect-metadata';
import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = {
    DATABASE_URL: 'postgresql://notes:notes@localhost:5432/notes_db',
    JWT_SECRET: 'x'.repeat(32),
  };

  it('accepts a valid environment and converts numbers', () => {
    const env = validateEnv({ ...valid, PORT: '4000', JWT_EXPIRES_IN: '900' });

    expect(env.PORT).toBe(4000);
    expect(env.JWT_EXPIRES_IN).toBe(900);
  });

  it('fails when DATABASE_URL is missing', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('fails when JWT_SECRET is shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'too-short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('fails for an invalid PORT', () => {
    expect(() => validateEnv({ ...valid, PORT: '99999' })).toThrow(/PORT/);
  });
});
