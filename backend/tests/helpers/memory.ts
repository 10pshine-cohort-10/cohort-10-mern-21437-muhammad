import type { NewUser, UserRepository } from '../../src/repositories/user.repository';
import type { NoteRepository } from '../../src/repositories/note.repository';
import type { Note, NoteFilters, NoteInput, ProfileStats, TagCount, UserRecord } from '../../src/types/domain';
import AppError from '../../src/utils/AppError';

/** In-memory stand-in for the users table. */
export class MemoryUserRepository implements UserRepository {
  readonly users: UserRecord[] = [];
  private nextId = 1;

  constructor(private readonly notes?: MemoryNoteRepository) {}

  async findByEmail(email: string): Promise<UserRecord | null> {
    return this.users.find((user) => user.email === email) ?? null;
  }

  async findById(id: number): Promise<UserRecord | null> {
    return this.users.find((user) => user.id === id) ?? null;
  }

  async create(input: NewUser): Promise<UserRecord> {
    if (this.users.some((user) => user.email === input.email)) {
      throw AppError.conflict('An account with this email already exists', [
        { field: 'email', message: 'This email is already registered' },
      ]);
    }
    const user: UserRecord = { id: this.nextId++, tokenVersion: 0, createdAt: new Date('2026-01-10T10:00:00.000Z'), ...input };
    this.users.push(user);
    return user;
  }

  async updateProfile(id: number, profile: { name: string; email: string }): Promise<UserRecord | null> {
    const user = await this.findById(id);
    if (!user) return null;
    if (this.users.some((other) => other.id !== id && other.email === profile.email)) {
      throw AppError.conflict('An account with this email already exists', [
        { field: 'email', message: 'This email is already registered' },
      ]);
    }
    Object.assign(user, profile);
    return user;
  }

  async bumpTokenVersion(id: number): Promise<void> {
    const user = await this.findById(id);
    if (user) user.tokenVersion += 1;
  }

  async getStats(id: number): Promise<ProfileStats> {
    const mine = this.notes?.all.filter((note) => note.userId === id) ?? [];
    return {
      totalNotes: mine.length,
      pinnedNotes: mine.filter((note) => note.isPinned).length,
      tags: new Set(mine.flatMap((note) => note.tags)).size,
    };
  }
}

interface StoredNote extends Note {
  userId: number;
  contentText: string;
}

/** In-memory stand-in for the notes tables, enforcing the same per-user scoping as the SQL. */
export class MemoryNoteRepository implements NoteRepository {
  readonly all: StoredNote[] = [];
  private nextId = 1;
  private clock = 0;

  private stamp(): string {
    this.clock += 1;
    return new Date(Date.UTC(2026, 0, 10, 10, 0, this.clock)).toISOString();
  }

  private strip(note: StoredNote): Note {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      isPinned: note.isPinned,
      tags: [...note.tags],
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
  }

  async list(userId: number, filters: NoteFilters): Promise<Note[]> {
    const search = filters.search?.toLowerCase();
    return this.all
      .filter((note) => note.userId === userId)
      .filter((note) => !search || note.title.toLowerCase().includes(search) || note.contentText.toLowerCase().includes(search))
      .filter((note) => !filters.tag || note.tags.includes(filters.tag))
      .filter((note) => filters.pinned === undefined || note.isPinned === filters.pinned)
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
      .map((note) => this.strip(note));
  }

  async findById(userId: number, id: number): Promise<Note | null> {
    const note = this.all.find((n) => n.id === id && n.userId === userId);
    return note ? this.strip(note) : null;
  }

  async create(userId: number, input: NoteInput): Promise<Note> {
    const now = this.stamp();
    const stored: StoredNote = { id: this.nextId++, userId, createdAt: now, updatedAt: now, ...input };
    this.all.push(stored);
    return this.strip(stored);
  }

  async createMany(userId: number, inputs: NoteInput[]): Promise<number> {
    for (const input of inputs) await this.create(userId, input);
    return inputs.length;
  }

  async update(userId: number, id: number, input: NoteInput): Promise<Note | null> {
    const note = this.all.find((n) => n.id === id && n.userId === userId);
    if (!note) return null;
    Object.assign(note, input, { updatedAt: this.stamp() });
    return this.strip(note);
  }

  async remove(userId: number, id: number): Promise<boolean> {
    const index = this.all.findIndex((n) => n.id === id && n.userId === userId);
    if (index === -1) return false;
    this.all.splice(index, 1);
    return true;
  }

  async tagCounts(userId: number): Promise<TagCount[]> {
    const counts = new Map<string, number>();
    for (const note of this.all.filter((n) => n.userId === userId)) {
      for (const tag of note.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }
}
