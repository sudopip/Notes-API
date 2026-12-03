import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotesService } from './notes.service';

describe('NotesService', () => {
  let service: NotesService;

  // Fake Prisma: we check *which queries* the service sends, especially that
  // every one is scoped to the current user's id.
  const prisma = {
    note: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    // Our fake transaction just runs the queries it is given.
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };

  const userId = '11111111-1111-4111-8111-111111111111';
  const noteId = '22222222-2222-4222-8222-222222222222';
  const recordNotFound = new Prisma.PrismaClientKnownRequestError(
    'No record was found',
    { code: 'P2025', clientVersion: 'test' },
  );

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [NotesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(NotesService);
  });

  it('create() stores the note for the current user', async () => {
    prisma.note.create.mockResolvedValue({ id: noteId });

    await service.create(userId, { title: 'T', content: 'C' });

    expect(prisma.note.create).toHaveBeenCalledWith({
      data: { title: 'T', content: 'C', userId },
    });
  });

  describe('findAll()', () => {
    it('only asks for the current user’s notes, page 1 by default', async () => {
      prisma.note.findMany.mockResolvedValue([]);
      prisma.note.count.mockResolvedValue(0);

      const result = await service.findAll(userId, { page: 1, limit: 10 });

      expect(prisma.note.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId }, skip: 0, take: 10 }),
      );
      expect(prisma.note.count).toHaveBeenCalledWith({ where: { userId } });
      expect(result.meta).toEqual({
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
      });
    });

    it('combines category, isPinned and search filters with userId', async () => {
      prisma.note.findMany.mockResolvedValue([]);
      prisma.note.count.mockResolvedValue(0);

      await service.findAll(userId, {
        category: 'work',
        isPinned: false,
        search: 'Meeting',
        page: 1,
        limit: 10,
      });

      expect(prisma.note.count).toHaveBeenCalledWith({
        where: {
          userId,
          category: 'work',
          isPinned: false,
          OR: [
            { title: { contains: 'Meeting', mode: 'insensitive' } },
            { content: { contains: 'Meeting', mode: 'insensitive' } },
          ],
        },
      });
    });

    it('calculates skip and totalPages from page and limit', async () => {
      prisma.note.findMany.mockResolvedValue([{ id: noteId }]);
      prisma.note.count.mockResolvedValue(23);

      const result = await service.findAll(userId, { page: 3, limit: 5 });

      expect(prisma.note.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 10, take: 5 }),
      );
      expect(result).toEqual({
        data: [{ id: noteId }],
        meta: { total: 23, page: 3, limit: 5, totalPages: 5 },
      });
    });
  });

  it('findOne() filters by id AND userId', async () => {
    prisma.note.findFirst.mockResolvedValue({ id: noteId, userId });

    await service.findOne(userId, noteId);

    expect(prisma.note.findFirst).toHaveBeenCalledWith({
      where: { id: noteId, userId },
    });
  });

  it('findOne() throws 404 when the note is missing or not owned', async () => {
    prisma.note.findFirst.mockResolvedValue(null);

    await expect(service.findOne(userId, noteId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('update() is scoped to the owner and maps "not found" to 404', async () => {
    prisma.note.update.mockRejectedValue(recordNotFound);

    await expect(
      service.update(userId, noteId, { title: 'New' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.note.update).toHaveBeenCalledWith({
      where: { id: noteId, userId },
      data: { title: 'New' },
    });
  });

  it('remove() is scoped to the owner and maps "not found" to 404', async () => {
    prisma.note.delete.mockRejectedValue(recordNotFound);

    await expect(service.remove(userId, noteId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.note.delete).toHaveBeenCalledWith({
      where: { id: noteId, userId },
    });
  });

  it('re-throws unexpected database errors unchanged', async () => {
    const boom = new Error('connection lost');
    prisma.note.delete.mockRejectedValue(boom);

    await expect(service.remove(userId, noteId)).rejects.toBe(boom);
  });
});
