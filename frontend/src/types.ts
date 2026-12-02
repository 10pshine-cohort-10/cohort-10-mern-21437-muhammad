export interface User {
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

export interface NotePayload {
  title: string;
  content: string;
  isPinned?: boolean;
  tags?: string[];
}

export interface TagCount {
  name: string;
  count: number;
}
