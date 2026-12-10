import { Generated } from 'kysely';

// These types describe the tables, so TypeScript can catch wrong column names.
// "Generated" means the database fills the value for us.

export interface UsersTable {
  id: Generated<string>;
  name: string;
  email: string;
  password_hash: string;
  created_at: Generated<Date>;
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
  user_id: string;
  version_no: number;
  file_name: string;
  mime_type: string;
  file_size: number;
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
  user_id: string;
  chunk_index: number;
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

export interface MessageCitationsTable {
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
  message_citations: MessageCitationsTable;
}
