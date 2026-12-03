import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client';

/** The one error shape every endpoint returns. */
export interface ErrorResponse {
  statusCode: number;
  error: string; // short name, e.g. "Not Found"
  message: string | string[]; // validation errors come as a list
  path: string;
  timestamp: string;
}

/**
 * Catches every error thrown anywhere in a request and turns it into an
 * ErrorResponse. Without it, Nest's default output differs between error
 * types and unexpected errors would just say "Internal server error" with
 * no log context.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const { statusCode, message } = this.resolve(exception);

    if (statusCode >= 500) {
      // Log the real error for us; send only a generic message to the client
      // so internal details (SQL, stack traces) never leak.
      this.logger.error(
        `${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ErrorResponse = {
      statusCode,
      error: this.statusName(statusCode),
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
    };
    response.status(statusCode).json(body);
  }

  private resolve(exception: unknown): {
    statusCode: number;
    message: string | string[];
  } {
    // Errors we throw on purpose (NotFoundException, ValidationPipe's
    // BadRequestException, the JWT guard's UnauthorizedException, ...).
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      const message =
        typeof res === 'object' && res !== null && 'message' in res
          ? (res as { message: string | string[] }).message
          : exception.message;
      return { statusCode: exception.getStatus(), message };
    }

    // Safety net for database errors a service did not handle itself.
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'A record with this value already exists',
        };
      }
      if (exception.code === 'P2025') {
        return {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Record not found',
        };
      }
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  // 404 -> "Not Found", 409 -> "Conflict", ...
  private statusName(statusCode: number): string {
    const name = (HttpStatus as Record<number, string | undefined>)[statusCode];
    if (!name) {
      return 'Error';
    }
    return name
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
}
