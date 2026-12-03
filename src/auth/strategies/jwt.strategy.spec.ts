import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const getOrThrow = jest.fn().mockReturnValue('x'.repeat(32));
  const config = { getOrThrow } as unknown as ConfigService;

  it('turns the token payload into the request user', () => {
    const strategy = new JwtStrategy(config);

    expect(
      strategy.validate({ sub: 'user-id', email: 'ali@example.com' }),
    ).toEqual({ id: 'user-id', email: 'ali@example.com' });
  });

  it('reads the secret from JWT_SECRET', () => {
    new JwtStrategy(config);

    expect(getOrThrow).toHaveBeenCalledWith('JWT_SECRET');
  });
});
