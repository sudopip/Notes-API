import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

// Full HTTP tests against the real app and database.
describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `auth-e2e-${Date.now()}@example.com`;
  const password = 'correct-horse-battery';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
  });

  describe('POST /api/v1/auth/register', () => {
    it('creates a user and returns a token without the password', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: email.toUpperCase(), password })
        .expect(201);

      const body = res.body as {
        accessToken: string;
        user: Record<string, unknown>;
      };
      expect(typeof body.accessToken).toBe('string');
      expect(body.user.email).toBe(email); // normalised to lower case
      expect(body.user).not.toHaveProperty('password');

      // The database holds a bcrypt hash, never the plain password.
      const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
      expect(stored.password).not.toBe(password);
      expect(stored.password.startsWith('$2')).toBe(true);
    });

    it('returns 409 for a duplicate email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(409);
    });

    it('returns 400 for an invalid email or a short password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'not-an-email', password })
        .expect(400);
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'short@example.com', password: '1234567' })
        .expect(400);
    });

    it('returns 400 for unknown properties', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'extra@example.com', password, isAdmin: true })
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('returns a token for correct credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);

      expect(typeof (res.body as { accessToken: string }).accessToken).toBe(
        'string',
      );
    });

    it('returns 401 for a wrong password', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'wrong-password' })
        .expect(401);
    });

    it('returns 401 for an unknown email', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody-here@example.com', password })
        .expect(401);
    });
  });

  describe('protected routes', () => {
    let token: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password });
      token = (res.body as { accessToken: string }).accessToken;
    });

    it('GET /auth/me returns the current user with a valid token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body).toMatchObject({ email });
      expect(res.body).not.toHaveProperty('password');
    });

    it('GET /auth/me returns 401 without a token', () => {
      return request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    });

    it('GET /auth/me returns 401 with a forged token', () => {
      return request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token.slice(0, -2)}xx`)
        .expect(401);
    });

    it('POST /auth/logout returns 200 with a token and 401 without', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .expect(401);
    });

    it('GET /auth/me returns 401 with an expired token', async () => {
      const user = await prisma.user.findUniqueOrThrow({ where: { email } });
      // Signed with the real secret, but it expired 10 seconds ago.
      const expired = await app
        .get(JwtService)
        .signAsync({ sub: user.id, email }, { expiresIn: -10 });

      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expired}`)
        .expect(401);
    });

    it('GET /auth/me returns 404 when the account was deleted', async () => {
      const goneEmail = `gone-${Date.now()}@example.com`;
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: goneEmail, password })
        .expect(201);
      const goneToken = (res.body as { accessToken: string }).accessToken;
      await prisma.user.delete({ where: { email: goneEmail } });

      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${goneToken}`)
        .expect(404);
    });
  });
});
