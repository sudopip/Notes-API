import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

/**
 * App-wide settings shared by main.ts and the e2e tests, so tests run
 * the app exactly the way production does.
 */
export function configureApp(app: INestApplication): void {
  // Every route is served under /api/v1 (e.g. GET /api/v1/health).
  app.setGlobalPrefix('api/v1');

  // Validates every incoming body/query against its DTO class.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties that have no decorator in the DTO
      forbidNonWhitelisted: true, // ...and reject the request if any were sent
      transform: true, // turn plain JSON into real DTO class instances
    }),
  );

  // Every error leaves the app in the same JSON shape (see the filter).
  app.useGlobalFilters(new AllExceptionsFilter());
}
