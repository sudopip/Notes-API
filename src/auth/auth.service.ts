import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client';
import { PublicUser, UsersService } from '../users/users.service';
import { AuthResponse, JwtPayload } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

// Cost factor for bcrypt: each +1 doubles the hashing time. 10 is a common default.
const BCRYPT_SALT_ROUNDS = 10;

// Used when the email does not exist, so login takes about as long either way
// and response time does not reveal which emails are registered.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  'dummy-password-for-timing',
  BCRYPT_SALT_ROUNDS,
);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    if (await this.usersService.existsByEmail(dto.email)) {
      throw new ConflictException('Email is already registered');
    }

    // Never store the plain-text password: store only its bcrypt hash.
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_SALT_ROUNDS);

    try {
      const user = await this.usersService.create(dto.email, passwordHash);
      return this.buildAuthResponse(user);
    } catch (error) {
      // Two requests with the same email at the same moment: the unique
      // index in the database rejects the second one (Prisma code P2002).
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    const passwordMatches = await bcrypt.compare(
      dto.password,
      user?.password ?? DUMMY_PASSWORD_HASH,
    );

    // Same message for "no such email" and "wrong password", so attackers
    // cannot find out which emails have accounts.
    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Remove the hash before the user object leaves this method.
    const { password: _password, ...publicUser } = user;
    return this.buildAuthResponse(publicUser);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      // The token is valid but the account was deleted after it was issued.
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async buildAuthResponse(user: PublicUser): Promise<AuthResponse> {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    return { accessToken, user };
  }
}
