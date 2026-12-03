import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { setupSwagger, SWAGGER_PATH } from './swagger';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Global prefix, validation and error format (see src/app.setup.ts).
  configureApp(app);
  // API documentation at /api/docs (see src/swagger.ts).
  setupSwagger(app);

  // Read PORT from the environment (.env), falling back to 3000.
  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3000);

  await app.listen(port);
  Logger.log(`Server running on http://localhost:${port}/api/v1`, 'Bootstrap');
  Logger.log(
    `Swagger docs on http://localhost:${port}/${SWAGGER_PATH}`,
    'Bootstrap',
  );
}

void bootstrap();
