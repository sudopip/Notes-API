import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { setupSwagger } from '../src/swagger';

interface OpenApiDoc {
  paths: Record<string, Record<string, { security?: unknown[] }>>;
  components: { securitySchemes: Record<string, { scheme: string }> };
}

describe('Error format and Swagger (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    setupSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('consistent error responses', () => {
    const expectErrorShape = (body: unknown, statusCode: number): void => {
      expect(body).toEqual({
        statusCode,
        error: expect.any(String) as unknown,
        message: expect.anything() as unknown,
        path: expect.any(String) as unknown,
        timestamp: expect.any(String) as unknown,
      });
    };

    it('400 validation error', async () => {
      const res = await http()
        .post('/api/v1/auth/register')
        .send({ email: 'bad' })
        .expect(400);
      expectErrorShape(res.body, 400);
      expect(Array.isArray((res.body as { message: unknown }).message)).toBe(
        true,
      );
    });

    it('401 unauthorized', async () => {
      const res = await http().get('/api/v1/notes').expect(401);
      expectErrorShape(res.body, 401);
      expect(res.body).toMatchObject({
        error: 'Unauthorized',
        path: '/api/v1/notes',
      });
    });

    it('404 unknown route', async () => {
      const res = await http().get('/api/v1/does-not-exist').expect(404);
      expectErrorShape(res.body, 404);
    });
  });

  describe('Swagger', () => {
    it('serves the UI at /api/docs', async () => {
      const res = await http().get('/api/docs').expect(200);
      expect(res.text).toContain('swagger');
    });

    it('documents every endpoint with Bearer auth on protected ones', async () => {
      const res = await http().get('/api/docs-json').expect(200);
      const doc = res.body as OpenApiDoc;

      expect(Object.keys(doc.paths).sort()).toEqual([
        '/api/v1/auth/login',
        '/api/v1/auth/logout',
        '/api/v1/auth/me',
        '/api/v1/auth/register',
        '/api/v1/health',
        '/api/v1/notes',
        '/api/v1/notes/search',
        '/api/v1/notes/{id}',
      ]);
      expect(doc.components.securitySchemes.bearer.scheme).toBe('bearer');
      expect(doc.paths['/api/v1/notes'].get.security).toBeDefined();
      expect(doc.paths['/api/v1/auth/me'].get.security).toBeDefined();
      expect(doc.paths['/api/v1/auth/login'].post.security).toBeUndefined();
    });
  });
});
