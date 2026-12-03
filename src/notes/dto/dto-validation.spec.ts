import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateNoteDto } from './create-note.dto';
import { ListNotesQueryDto } from './list-notes-query.dto';
import { UpdateNoteDto } from './update-note.dto';

// Runs a DTO the same way the global ValidationPipe does:
// transform plain input into the class, then validate it.
async function check<T extends object>(
  cls: new () => T,
  input: Record<string, unknown>,
): Promise<{ value: T; errors: string[] }> {
  const value = plainToInstance(cls, input);
  const errors = await validate(value, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { value, errors: errors.map((e) => e.property) };
}

describe('Notes DTO validation', () => {
  describe('CreateNoteDto', () => {
    it('accepts a valid note and trims text', async () => {
      const { value, errors } = await check(CreateNoteDto, {
        title: '  Title  ',
        content: ' Body ',
        category: ' work ',
        isPinned: true,
      });

      expect(errors).toEqual([]);
      expect(value).toMatchObject({
        title: 'Title',
        content: 'Body',
        category: 'work',
      });
    });

    it('rejects empty or whitespace-only title and content', async () => {
      const { errors } = await check(CreateNoteDto, {
        title: '   ',
        content: '',
      });

      expect(errors.sort()).toEqual(['content', 'title']);
    });

    it('rejects isPinned as a string and unknown properties', async () => {
      const { errors } = await check(CreateNoteDto, {
        title: 'T',
        content: 'C',
        isPinned: 'true',
        userId: 'someone-else',
      });

      expect(errors.sort()).toEqual(['isPinned', 'userId']);
    });
  });

  describe('UpdateNoteDto', () => {
    it('accepts a single field and null category', async () => {
      expect((await check(UpdateNoteDto, { isPinned: false })).errors).toEqual(
        [],
      );
      expect((await check(UpdateNoteDto, { category: null })).errors).toEqual(
        [],
      );
    });

    it('still rejects an empty title', async () => {
      expect((await check(UpdateNoteDto, { title: ' ' })).errors).toEqual([
        'title',
      ]);
    });
  });

  describe('ListNotesQueryDto', () => {
    it('converts query strings to numbers and booleans', async () => {
      const { value, errors } = await check(ListNotesQueryDto, {
        page: '2',
        limit: '5',
        isPinned: 'false',
      });

      expect(errors).toEqual([]);
      expect(value).toMatchObject({ page: 2, limit: 5, isPinned: false });
    });

    it('uses page 1 and limit 10 by default', async () => {
      const { value } = await check(ListNotesQueryDto, {});

      expect(value).toMatchObject({ page: 1, limit: 10 });
    });

    it('rejects out-of-range or invalid values', async () => {
      const { errors } = await check(ListNotesQueryDto, {
        page: '0',
        limit: '101',
        isPinned: 'yes',
      });

      expect(errors.sort()).toEqual(['isPinned', 'limit', 'page']);
    });
  });
});
