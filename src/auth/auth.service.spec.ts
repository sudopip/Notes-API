import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let authService: AuthService;

  // Fakes: unit tests check AuthService's logic without a database.
  const usersService = {
    existsByEmail: jest.fn(),
    create: jest.fn(),
    findByEmailWithPassword: jest.fn(),
    findById: jest.fn(),
  };
  const jwtService = { signAsync: jest.fn().mockResolvedValue('signed.jwt') };

  const now = new Date();
  const publicUser = {
    id: '6f1c1d2e-0000-4000-8000-000000000001',
    email: 'ali@example.com',
    createdAt: now,
    updatedAt: now,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();
    authService = moduleRef.get(AuthService);
  });

  describe('register', () => {
    it('hashes the password, creates the user and returns a token', async () => {
      usersService.existsByEmail.mockResolvedValue(false);
      usersService.create.mockResolvedValue(publicUser);

      const result = await authService.register({
        email: 'ali@example.com',
        password: 'super-secret',
      });

      const [email, storedHash] = usersService.create.mock.calls[0] as [
        string,
        string,
      ];
      expect(email).toBe('ali@example.com');
      expect(storedHash).not.toBe('super-secret');
      expect(await bcrypt.compare('super-secret', storedHash)).toBe(true);
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: publicUser.id,
        email: publicUser.email,
      });
      expect(result).toEqual({ accessToken: 'signed.jwt', user: publicUser });
    });

    it('rejects an email that is already registered', async () => {
      usersService.existsByEmail.mockResolvedValue(true);

      await expect(
        authService.register({
          email: 'ali@example.com',
          password: 'x'.repeat(8),
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(usersService.create).not.toHaveBeenCalled();
    });
  });

  describe('register (race condition)', () => {
    it('returns 409 when the database rejects a duplicate email', async () => {
      // Both requests passed the "exists?" check; the unique index stops the second.
      usersService.existsByEmail.mockResolvedValue(false);
      usersService.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        authService.register({
          email: 'ali@example.com',
          password: 'super-secret',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('returns a token and no password hash for correct credentials', async () => {
      const password = await bcrypt.hash('super-secret', 4);
      usersService.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        password,
      });

      const result = await authService.login({
        email: 'ali@example.com',
        password: 'super-secret',
      });

      expect(result.accessToken).toBe('signed.jwt');
      expect(result.user).toEqual(publicUser);
      expect(result.user).not.toHaveProperty('password');
    });

    it('rejects a wrong password', async () => {
      const password = await bcrypt.hash('super-secret', 4);
      usersService.findByEmailWithPassword.mockResolvedValue({
        ...publicUser,
        password,
      });

      await expect(
        authService.login({ email: 'ali@example.com', password: 'wrong-pass' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an unknown email with the same error', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nobody@example.com',
          password: 'whatever1',
        }),
      ).rejects.toThrow('Invalid email or password');
    });
  });

  describe('getProfile', () => {
    it('returns the public user', async () => {
      usersService.findById.mockResolvedValue(publicUser);

      await expect(authService.getProfile(publicUser.id)).resolves.toEqual(
        publicUser,
      );
    });

    it('throws 404 when the account no longer exists', async () => {
      usersService.findById.mockResolvedValue(null);

      await expect(authService.getProfile('gone')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
