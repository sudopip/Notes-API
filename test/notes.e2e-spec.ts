import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

interface NoteBody {
  id: string;
  title: string;
  content: string;
  category: string | null;
  isPinned: boolean;
  userId: string;
}

interface PageBody {
  data: NoteBody[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

// Full HTTP tests for /notes with two real users: "alice" and "bob".
describe('Notes (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const run = Date.now();
  const aliceEmail = `alice-${run}@example.com`;
  const bobEmail = `bob-${run}@example.com`;
  let aliceToken: string;
  let bobToken: string;

  const http = () => request(app.getHttpServer());

  async function registerAndGetToken(email: string): Promise<string> {
    const res = await http()
      .post('/api/v1/auth/register')
      .send({ email, password: 'password123' })
      .expect(201);
    return (res.body as { accessToken: string }).accessToken;
  }

  async function createNote(
    token: string,
    body: Record<string, unknown>,
  ): Promise<NoteBody> {
    const res = await http()
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token}`)
      .send(body)
      .expect(201);
    return res.body as NoteBody;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    aliceToken = await registerAndGetToken(aliceEmail);
    bobToken = await registerAndGetToken(bobEmail);
  });

  afterAll(async () => {
    // Deleting the users also deletes their notes (cascade).
    await prisma.user.deleteMany({
      where: { email: { in: [aliceEmail, bobEmail] } },
    });
    await app.close();
  });

  describe('without a token', () => {
    it('every notes route returns 401', async () => {
      const id = '00000000-0000-4000-8000-000000000000';
      await http().get('/api/v1/notes').expect(401);
      await http().post('/api/v1/notes').send({}).expect(401);
      await http().get(`/api/v1/notes/${id}`).expect(401);
      await http().patch(`/api/v1/notes/${id}`).send({}).expect(401);
      await http().delete(`/api/v1/notes/${id}`).expect(401);
    });
  });

  describe('CRUD for the owner', () => {
    it('creates a note with defaults', async () => {
      const note = await createNote(aliceToken, {
        title: '  Shopping  ',
        content: 'Milk, bread',
      });

      expect(note).toMatchObject({
        title: 'Shopping', // trimmed
        content: 'Milk, bread',
        category: null,
        isPinned: false,
      });
    });

    it('rejects invalid bodies with 400', async () => {
      const auth = { Authorization: `Bearer ${aliceToken}` };
      await http()
        .post('/api/v1/notes')
        .set(auth)
        .send({ content: 'x' })
        .expect(400);
      await http()
        .post('/api/v1/notes')
        .set(auth)
        .send({ title: '   ', content: 'x' })
        .expect(400);
      await http()
        .post('/api/v1/notes')
        .set(auth)
        .send({ title: 'T', content: 'x', userId: 'someone-else' })
        .expect(400); // unknown property
      await http()
        .post('/api/v1/notes')
        .set(auth)
        .send({ title: 'T', content: 'x', isPinned: 'yes' })
        .expect(400);
    });

    it('lists only my notes, pinned first', async () => {
      await createNote(aliceToken, {
        title: 'Pinned',
        content: 'important',
        isPinned: true,
      });

      const res = await http()
        .get('/api/v1/notes')
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);
      const notes = (res.body as PageBody).data;

      expect(notes.length).toBeGreaterThanOrEqual(2);
      expect(notes[0].title).toBe('Pinned');
      expect(notes.every((n) => n.userId === notes[0].userId)).toBe(true);
    });

    it('gets, updates and deletes a single note', async () => {
      const auth = { Authorization: `Bearer ${aliceToken}` };
      const note = await createNote(aliceToken, {
        title: 'Draft',
        content: 'v1',
        category: 'work',
      });

      await http().get(`/api/v1/notes/${note.id}`).set(auth).expect(200);

      const updated = await http()
        .patch(`/api/v1/notes/${note.id}`)
        .set(auth)
        .send({ content: 'v2', isPinned: true })
        .expect(200);
      expect(updated.body).toMatchObject({
        title: 'Draft', // untouched
        content: 'v2',
        isPinned: true,
        category: 'work',
      });

      const cleared = await http()
        .patch(`/api/v1/notes/${note.id}`)
        .set(auth)
        .send({ category: null })
        .expect(200);
      expect((cleared.body as NoteBody).category).toBeNull();

      await http().delete(`/api/v1/notes/${note.id}`).set(auth).expect(204);
      await http().get(`/api/v1/notes/${note.id}`).set(auth).expect(404);
    });

    it('returns 400 for a malformed id and 404 for an unknown one', async () => {
      const auth = { Authorization: `Bearer ${aliceToken}` };
      await http().get('/api/v1/notes/not-a-uuid').set(auth).expect(400);
      await http()
        .get('/api/v1/notes/00000000-0000-4000-8000-000000000000')
        .set(auth)
        .expect(404);
    });
  });

  describe('ownership', () => {
    let aliceNote: NoteBody;

    beforeAll(async () => {
      aliceNote = await createNote(aliceToken, {
        title: 'Alice secret',
        content: 'Only for Alice',
      });
    });

    it('bob cannot read, update or delete alice’s note (404)', async () => {
      const bob = { Authorization: `Bearer ${bobToken}` };
      const url = `/api/v1/notes/${aliceNote.id}`;

      await http().get(url).set(bob).expect(404);
      await http().patch(url).set(bob).send({ title: 'Hacked' }).expect(404);
      await http().delete(url).set(bob).expect(404);

      // The note is unchanged and still there for Alice.
      const res = await http()
        .get(url)
        .set('Authorization', `Bearer ${aliceToken}`)
        .expect(200);
      expect((res.body as NoteBody).title).toBe('Alice secret');
    });

    it('bob’s list does not contain alice’s notes', async () => {
      const res = await http()
        .get('/api/v1/notes')
        .set('Authorization', `Bearer ${bobToken}`)
        .expect(200);
      const ids = (res.body as PageBody).data.map((n) => n.id);

      expect(ids).not.toContain(aliceNote.id);
    });
  });

  describe('search, filters and pagination', () => {
    // A separate user so the counts below are exact.
    const carolEmail = `carol-${run}@example.com`;
    let carolToken: string;

    const list = async (url: string): Promise<PageBody> => {
      const res = await http()
        .get(url)
        .set('Authorization', `Bearer ${carolToken}`)
        .expect(200);
      return res.body as PageBody;
    };

    beforeAll(async () => {
      carolToken = await registerAndGetToken(carolEmail);
      const notes = [
        {
          title: 'Team meeting',
          content: 'Agenda',
          category: 'work',
          isPinned: true,
        },
        {
          title: 'Groceries',
          content: 'eggs and MEETING snacks',
          category: 'home',
        },
        { title: 'Report', content: 'Q4 numbers', category: 'work' },
        { title: 'Gym', content: 'Leg day', category: 'health' },
        { title: 'Ideas', content: 'Side project' },
      ];
      // Created one by one so createdAt order is predictable.
      for (const note of notes) {
        await createNote(carolToken, note);
      }
    });

    afterAll(async () => {
      await prisma.user.deleteMany({ where: { email: carolEmail } });
    });

    it('returns data plus pagination meta (default limit 10)', async () => {
      const page = await list('/api/v1/notes');

      expect(page.data).toHaveLength(5);
      expect(page.meta).toEqual({
        total: 5,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
      expect(page.data[0].title).toBe('Team meeting'); // pinned first
      expect(page.data[1].title).toBe('Ideas'); // then newest first
    });

    it('paginates with page and limit', async () => {
      const page1 = await list('/api/v1/notes?limit=2&page=1');
      const page3 = await list('/api/v1/notes?limit=2&page=3');

      expect(page1.data).toHaveLength(2);
      expect(page1.meta).toEqual({
        total: 5,
        page: 1,
        limit: 2,
        totalPages: 3,
      });
      expect(page3.data).toHaveLength(1);
      const all = [
        ...page1.data,
        ...(await list('/api/v1/notes?limit=2&page=2')).data,
        ...page3.data,
      ];
      expect(new Set(all.map((n) => n.id)).size).toBe(5); // no duplicates across pages
    });

    it('filters by category', async () => {
      const page = await list('/api/v1/notes?category=work');

      expect(page.meta.total).toBe(2);
      expect(page.data.every((n) => n.category === 'work')).toBe(true);
    });

    it('filters by pinned status', async () => {
      expect((await list('/api/v1/notes?isPinned=true')).meta.total).toBe(1);
      expect((await list('/api/v1/notes?isPinned=false')).meta.total).toBe(4);
    });

    it('searches title and content, ignoring case (?search=)', async () => {
      const page = await list('/api/v1/notes?search=meeting');

      expect(page.data.map((n) => n.title).sort()).toEqual([
        'Groceries',
        'Team meeting',
      ]);
    });

    it('GET /notes/search?q= works and combines with filters', async () => {
      const all = await list('/api/v1/notes/search?q=MEETING');
      const workOnly = await list(
        '/api/v1/notes/search?q=meeting&category=work',
      );

      expect(all.meta.total).toBe(2);
      expect(workOnly.data.map((n) => n.title)).toEqual(['Team meeting']);
    });

    it('search only looks at the current user’s notes', async () => {
      // Alice has "Alice secret"; Carol must not find it.
      expect((await list('/api/v1/notes/search?q=Alice')).meta.total).toBe(0);
    });

    it('rejects invalid query parameters with 400', async () => {
      const auth = { Authorization: `Bearer ${carolToken}` };
      await http().get('/api/v1/notes/search').set(auth).expect(400); // q missing
      await http().get('/api/v1/notes?isPinned=yes').set(auth).expect(400);
      await http().get('/api/v1/notes?page=0').set(auth).expect(400);
      await http().get('/api/v1/notes?limit=101').set(auth).expect(400);
      await http().get('/api/v1/notes?limit=abc').set(auth).expect(400);
      await http().get('/api/v1/notes?sort=title').set(auth).expect(400); // unknown
    });
  });
});
