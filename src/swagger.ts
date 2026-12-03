import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'api/docs';

/**
 * Interactive API docs at /api/docs (raw OpenAPI JSON at /api/docs-json).
 * Click "Authorize", paste an access token from /auth/login, and the
 * protected endpoints can be tried right in the browser.
 */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Notes API')
    .setDescription(
      'REST API for managing personal notes. Register or log in, then use ' +
        'the access token with the "Authorize" button.',
    )
    .setVersion('1.0')
    // Adds the "Authorize" button. Routes marked @ApiBearerAuth() use it.
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Paste the accessToken returned by /auth/login',
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    swaggerOptions: { persistAuthorization: true }, // keep the token on reload
  });
}
