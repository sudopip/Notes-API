import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));

  // A minimal fake of what Nest passes to a filter for an HTTP request.
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', url: '/api/v1/notes/x' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;

  let logError: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    // Silence (and record) the error log during tests.
    logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  const sentBody = (): Record<string, unknown> =>
    (json.mock.calls[0] as [Record<string, unknown>])[0];

  it('formats HttpExceptions with their status and message', () => {
    filter.catch(new NotFoundException('Note not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(sentBody()).toMatchObject({
      statusCode: 404,
      error: 'Not Found',
      message: 'Note not found',
      path: '/api/v1/notes/x',
    });
    expect(typeof sentBody().timestamp).toBe('string');
  });

  it('keeps the list of validation messages', () => {
    filter.catch(
      new BadRequestException(['title must not be empty', 'x is bad']),
      host,
    );

    expect(sentBody()).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: ['title must not be empty', 'x is bad'],
    });
  });

  it('maps a Prisma unique-constraint error to 409', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: 'test',
    });

    filter.catch(error, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(sentBody()).toMatchObject({ error: 'Conflict' });
  });

  it('hides unexpected errors behind a generic 500 and logs them', () => {
    filter.catch(new Error('SELECT * FROM secret_table failed'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(sentBody()).toMatchObject({
      statusCode: 500,
      error: 'Internal Server Error',
      message: 'Internal server error',
    });
    expect(JSON.stringify(sentBody())).not.toContain('secret_table');
    expect(logError).toHaveBeenCalled();
  });
});
