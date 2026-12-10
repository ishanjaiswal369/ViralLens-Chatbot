import { type Kysely, sql } from 'kysely';

/** bge-base-en-v1.5 output size. Changing the embedding model needs a new migration. */
const EMBEDDING_DIMENSIONS = 768;

const uuidPk = sql`gen_random_uuid()`;
const now = sql`now()`;

// Every child table carries user_id, and the composite foreign keys below make
// the database reject a row whose owner differs from its parent's owner.
export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS vector`.execute(db);

  await db.schema
    .createTable('users')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('name', 'text', (c) => c.notNull())
    .addColumn('email', 'text', (c) => c.notNull())
    .addColumn('password_hash', 'text', (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .execute();
  await sql`CREATE UNIQUE INDEX users_email_unique ON users (lower(email))`.execute(db);

  await db.schema
    .createTable('documents')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text', (c) => c.notNull())
    .addColumn('active_version_id', 'uuid')
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addUniqueConstraint('documents_id_user_unique', ['id', 'user_id'])
    .execute();
  await db.schema.createIndex('documents_user_idx').on('documents').column('user_id').execute();

  await db.schema
    .createTable('document_versions')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('document_id', 'uuid', (c) => c.notNull())
    .addColumn('user_id', 'uuid', (c) => c.notNull())
    .addColumn('version_no', 'integer', (c) => c.notNull())
    .addColumn('original_filename', 'text', (c) => c.notNull())
    .addColumn('mime_type', 'text', (c) => c.notNull())
    .addColumn('size_bytes', 'integer', (c) => c.notNull())
    .addColumn('sha256', 'char(64)', (c) => c.notNull())
    .addColumn('storage_key', 'text', (c) => c.notNull())
    .addColumn('status', 'text', (c) =>
      c
        .notNull()
        .defaultTo('pending')
        .check(sql`status IN ('pending', 'processing', 'ready', 'failed')`),
    )
    .addColumn('error', 'text')
    .addColumn('summary', 'text')
    .addColumn('page_count', 'integer')
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addForeignKeyConstraint(
      'document_versions_document_fk',
      ['document_id', 'user_id'],
      'documents',
      ['id', 'user_id'],
      (fk) => fk.onDelete('cascade'),
    )
    .addUniqueConstraint('document_versions_number_unique', ['document_id', 'version_no'])
    .addUniqueConstraint('document_versions_id_document_unique', ['id', 'document_id'])
    .addUniqueConstraint('document_versions_owner_unique', ['id', 'document_id', 'user_id'])
    .execute();

  // The active version must belong to the same document. Only active_version_id
  // is nulled on delete (column list needs PostgreSQL 15+).
  await sql`
    ALTER TABLE documents ADD CONSTRAINT documents_active_version_fk
    FOREIGN KEY (active_version_id, id) REFERENCES document_versions (id, document_id)
    ON DELETE SET NULL (active_version_id)
  `.execute(db);

  await db.schema
    .createTable('chunks')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('version_id', 'uuid', (c) => c.notNull())
    .addColumn('document_id', 'uuid', (c) => c.notNull())
    .addColumn('user_id', 'uuid', (c) => c.notNull())
    .addColumn('chunk_index', 'integer', (c) => c.notNull())
    .addColumn('page_start', 'integer')
    .addColumn('page_end', 'integer')
    .addColumn('is_table', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('content', 'text', (c) => c.notNull())
    .addColumn('token_count', 'integer', (c) => c.notNull())
    .addColumn('embedding', sql`vector(${sql.raw(String(EMBEDDING_DIMENSIONS))})`, (c) =>
      c.notNull(),
    )
    .addColumn('content_tsv', sql`tsvector`, (c) =>
      c.generatedAlwaysAs(sql`to_tsvector('english', content)`).stored(),
    )
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addForeignKeyConstraint(
      'chunks_version_fk',
      ['version_id', 'document_id', 'user_id'],
      'document_versions',
      ['id', 'document_id', 'user_id'],
      (fk) => fk.onDelete('cascade'),
    )
    .addUniqueConstraint('chunks_position_unique', ['version_id', 'chunk_index'])
    .addUniqueConstraint('chunks_id_user_unique', ['id', 'user_id'])
    .execute();
  await db.schema.createIndex('chunks_user_idx').on('chunks').column('user_id').execute();
  await db.schema
    .createIndex('chunks_content_tsv_idx')
    .on('chunks')
    .using('gin')
    .column('content_tsv')
    .execute();
  await sql`
    CREATE INDEX chunks_embedding_idx ON chunks USING hnsw (embedding vector_cosine_ops)
  `.execute(db);

  await db.schema
    .createTable('conversations')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text')
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addColumn('updated_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addUniqueConstraint('conversations_id_user_unique', ['id', 'user_id'])
    .execute();
  await db.schema
    .createIndex('conversations_user_idx')
    .on('conversations')
    .columns(['user_id', 'updated_at'])
    .execute();

  await db.schema
    .createTable('messages')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(uuidPk))
    .addColumn('conversation_id', 'uuid', (c) => c.notNull())
    .addColumn('user_id', 'uuid', (c) => c.notNull())
    .addColumn('role', 'text', (c) => c.notNull().check(sql`role IN ('user', 'assistant')`))
    .addColumn('content', 'text', (c) => c.notNull())
    .addColumn('created_at', 'timestamptz', (c) => c.notNull().defaultTo(now))
    .addForeignKeyConstraint(
      'messages_conversation_fk',
      ['conversation_id', 'user_id'],
      'conversations',
      ['id', 'user_id'],
      (fk) => fk.onDelete('cascade'),
    )
    .addUniqueConstraint('messages_id_user_unique', ['id', 'user_id'])
    .execute();
  await db.schema
    .createIndex('messages_conversation_idx')
    .on('messages')
    .columns(['conversation_id', 'created_at'])
    .execute();

  await db.schema
    .createTable('message_citations')
    .addColumn('message_id', 'uuid', (c) => c.notNull())
    .addColumn('chunk_id', 'uuid', (c) => c.notNull())
    .addColumn('user_id', 'uuid', (c) => c.notNull())
    .addColumn('marker', 'integer', (c) => c.notNull())
    .addPrimaryKeyConstraint('message_citations_pk', ['message_id', 'marker'])
    .addForeignKeyConstraint(
      'message_citations_message_fk',
      ['message_id', 'user_id'],
      'messages',
      ['id', 'user_id'],
      (fk) => fk.onDelete('cascade'),
    )
    .addForeignKeyConstraint(
      'message_citations_chunk_fk',
      ['chunk_id', 'user_id'],
      'chunks',
      ['id', 'user_id'],
      (fk) => fk.onDelete('cascade'),
    )
    .execute();
  await db.schema
    .createIndex('message_citations_chunk_idx')
    .on('message_citations')
    .column('chunk_id')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`ALTER TABLE documents DROP CONSTRAINT documents_active_version_fk`.execute(db);
  for (const table of [
    'message_citations',
    'messages',
    'conversations',
    'chunks',
    'document_versions',
    'documents',
    'users',
  ]) {
    await db.schema.dropTable(table).execute();
  }
}
