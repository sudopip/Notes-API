import { PublicUser } from '../users/users.service';

/** What we put inside the JWT. `sub` (subject) is the standard claim for the user id. */
export interface JwtPayload {
  sub: string;
  email: string;
}

/** The user attached to `request.user` after the JWT guard succeeds. */
export interface AuthenticatedUser {
  id: string;
  email: string;
}

/** Response body of register and login. */
export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}
