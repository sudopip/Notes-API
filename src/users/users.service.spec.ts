import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  const prisma = {
    user: {
      create: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
    },
  };
  // The columns every "public" query must select: no password.
  const publicSelect = {
    id: true,
    email: true,
    createdAt: true,
    updatedAt: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  it('create() stores the hash and never selects the password back', async () => {
    await service.create('ali@example.com', 'hash');

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: { email: 'ali@example.com', password: 'hash' },
      select: publicSelect,
    });
  });

  it('findById() never selects the password', async () => {
    await service.findById('user-id');

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-id' },
      select: publicSelect,
    });
  });

  it('findByEmailWithPassword() returns the full row (for login only)', async () => {
    await service.findByEmailWithPassword('ali@example.com');

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'ali@example.com' },
    });
  });

  it('existsByEmail() is true only when a user has that email', async () => {
    prisma.user.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);

    await expect(service.existsByEmail('a@example.com')).resolves.toBe(true);
    await expect(service.existsByEmail('b@example.com')).resolves.toBe(false);
  });
});
