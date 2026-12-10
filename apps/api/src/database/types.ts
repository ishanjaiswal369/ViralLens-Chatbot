import { Generated } from 'kysely';

// These types describe the tables, so TypeScript can catch wrong column names.
// "Generated" means the database fills the value for us.

export interface UsersTable {
  id: Generated<string>;
  email: string;
  password_hash: string;
}

export interface DocumentsTable {
  id: Generated<string>;
  user_id: string;
  title: string;
  active_version_id: string | null;
  created_at: Generated<Date>;
}

export interface DocumentVersionsTable {
  id: Generated<string>;
  document_id: string;
  version_no: number;
  mime_type: string;
  sha256: string;
  storage_path: string;
  status: Generated<'pending' | 'processing' | 'ready' | 'failed'>;
  error: string | null;
  summary: string | null;
  created_at: Generated<Date>;
}

export interface ChunksTable {
  id: Generated<string>;
  version_id: string;
  page_number: number | null;
  content: string;
  embedding: string; // looks like "[0.1,0.2,...]"
  search_text: Generated<string>;
}

export interface MessagesTable {
  id: Generated<string>;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: Generated<Date>;
}

export interface MessageSourcesTable {
  message_id: string;
  chunk_id: string;
  number: number;
}

export interface Database {
  users: UsersTable;
  documents: DocumentsTable;
  document_versions: DocumentVersionsTable;
  chunks: ChunksTable;
  messages: MessagesTable;
  message_sources: MessageSourcesTable;
}
