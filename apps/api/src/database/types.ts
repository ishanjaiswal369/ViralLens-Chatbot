import type { ColumnType, Generated, GeneratedAlways } from 'kysely';

type CreatedAt = ColumnType<Date, never, never>;
type UpdatedAt = ColumnType<Date, never, Date>;

export type VersionStatus = 'pending' | 'processing' | 'ready' | 'failed';
export type MessageRole = 'user' | 'assistant';

export interface UsersTable {
  id: Generated<string>;
  name: string;
  email: string;
  password_hash: string;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface DocumentsTable {
  id: Generated<string>;
  user_id: string;
  title: string;
  active_version_id: string | null;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface DocumentVersionsTable {
  id: Generated<string>;
  document_id: string;
  user_id: string;
  version_no: number;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  storage_key: string;
  status: Generated<VersionStatus>;
  error: string | null;
  summary: string | null;
  page_count: number | null;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface ChunksTable {
  id: Generated<string>;
  version_id: string;
  document_id: string;
  user_id: string;
  chunk_index: number;
  page_start: number | null;
  page_end: number | null;
  is_table: Generated<boolean>;
  content: string;
  token_count: number;
  /** pgvector text format: "[0.1,0.2,...]" */
  embedding: string;
  content_tsv: GeneratedAlways<string>;
  created_at: CreatedAt;
}

export interface ConversationsTable {
  id: Generated<string>;
  user_id: string;
  title: string | null;
  created_at: CreatedAt;
  updated_at: UpdatedAt;
}

export interface MessagesTable {
  id: Generated<string>;
  conversation_id: string;
  user_id: string;
  role: MessageRole;
  content: string;
  created_at: CreatedAt;
}

export interface MessageCitationsTable {
  message_id: string;
  chunk_id: string;
  user_id: string;
  marker: number;
}

export interface Database {
  users: UsersTable;
  documents: DocumentsTable;
  document_versions: DocumentVersionsTable;
  chunks: ChunksTable;
  conversations: ConversationsTable;
  messages: MessagesTable;
  message_citations: MessageCitationsTable;
}
