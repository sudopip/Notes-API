import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

// Runs against the real PostgreSQL database from DATABASE_URL.
// Each test creates its own user with a unique email and cleans up after itself.
describe('Database schema (e2e)', () => {
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  const uniqueEmail = (): string =>
    `db-test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule],
    }).compile();
    await moduleRef.init();
    prisma = moduleRef.get(PrismaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('creates a user with notes and applies defaults', async () => {
    const user = await prisma.user.create({
      data: {
        email: uniqueEmail(),
        password: 'hashed-password',
        notes: { create: [{ title: 'First', content: 'Hello' }] },
      },
      include: { notes: true },
    });

    expect(user.notes).toHaveLength(1);
    expect(user.notes[0]).toMatchObject({
      title: 'First',
      isPinned: false, // @default(false)
      category: null, // optional field
      userId: user.id,
    });

    await prisma.user.delete({ where: { id: user.id } });
  });

  it('rejects a duplicate email (unique constraint)', async () => {
    const email = uniqueEmail();
    const user = await prisma.user.create({ data: { email, password: 'x' } });

    await expect(
      prisma.user.create({ data: { email, password: 'y' } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    await prisma.user.delete({ where: { id: user.id } });
  });

  it('deletes a user’s notes when the user is deleted (cascade)', async () => {
    const user = await prisma.user.create({
      data: {
        email: uniqueEmail(),
        password: 'x',
        notes: {
          create: [
            { title: 'A', content: 'a' },
            { title: 'B', content: 'b' },
          ],
        },
      },
    });

    await prisma.user.delete({ where: { id: user.id } });

    const remaining = await prisma.note.count({ where: { userId: user.id } });
    expect(remaining).toBe(0);
  });

  it('rejects a note whose user does not exist (foreign key)', async () => {
    await expect(
      prisma.note.create({
        data: {
          title: 'Orphan',
          content: 'no owner',
          userId: '00000000-0000-0000-0000-000000000000',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });
});
