import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Put @UseGuards(JwtAuthGuard) on a controller or route to require a valid
 * access token. Without one the request is rejected with 401 Unauthorized.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
