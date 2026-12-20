export interface UserRecord {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  tokenVersion: number;
  createdAt: Date;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface ProfileStats {
  totalNotes: number;
  pinnedNotes: number;
  tags: number;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  isPinned: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

/** A note as the service hands it to the repository: content is already sanitised. */
export interface NoteInput {
  title: string;
  content: string;
  contentText: string;
  isPinned: boolean;
  tags: string[];
}

export interface NoteFilters {
  search?: string;
  tag?: string;
  pinned?: boolean;
}

export interface TagCount {
  name: string;
  count: number;
}
