import { Test } from '@nestjs/testing';
import { NotesController } from './notes.controller';
import { NotesService } from './notes.service';

// The controller should only pass the current user's id and the input to
// the service. These tests check that wiring.
describe('NotesController', () => {
  let controller: NotesController;
  const notesService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const user = { id: 'user-id', email: 'ali@example.com' };
  const noteId = '22222222-2222-4222-8222-222222222222';

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [NotesController],
      providers: [{ provide: NotesService, useValue: notesService }],
    }).compile();
    controller = moduleRef.get(NotesController);
  });

  it('passes the user id from the token to every service call', async () => {
    await controller.create(user, { title: 'T', content: 'C' });
    await controller.findAll(user, { page: 1, limit: 10 });
    await controller.findOne(user, noteId);
    await controller.update(user, noteId, { title: 'New' });
    await controller.remove(user, noteId);

    expect(notesService.create).toHaveBeenCalledWith('user-id', {
      title: 'T',
      content: 'C',
    });
    expect(notesService.findAll).toHaveBeenCalledWith('user-id', {
      page: 1,
      limit: 10,
    });
    expect(notesService.findOne).toHaveBeenCalledWith('user-id', noteId);
    expect(notesService.update).toHaveBeenCalledWith('user-id', noteId, {
      title: 'New',
    });
    expect(notesService.remove).toHaveBeenCalledWith('user-id', noteId);
  });

  it('search() turns q into the search filter and keeps other filters', async () => {
    await controller.search(user, {
      q: 'meeting',
      category: 'work',
      page: 2,
      limit: 5,
    });

    expect(notesService.findAll).toHaveBeenCalledWith('user-id', {
      search: 'meeting',
      category: 'work',
      page: 2,
      limit: 5,
    });
  });
});
