import { Kysely, sql } from 'kysely';

// up() creates the tables. down() removes them.
// "onDelete cascade" means: delete the parent and its children are deleted too.
export async function up(db: Kysely<any>): Promise<void> {
  // pgvector lets Postgres store and search embeddings
  await sql`CREATE EXTENSION IF NOT EXISTS vector`.execute(db);

  await db.schema
    .createTable('users')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('email', 'text', (col) => col.notNull().unique())
    .addColumn('password_hash', 'text', (col) => col.notNull())
    .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable('documents')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text', (col) => col.notNull())
    // the version used for answering questions (linked below)
    .addColumn('active_version_id', 'uuid')
    .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // one row for every uploaded file
  await db.schema
    .createTable('document_versions')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('document_id', 'uuid', (col) =>
      col.notNull().references('documents.id').onDelete('cascade'),
    )
    .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('version_no', 'integer', (col) => col.notNull())
    .addColumn('file_name', 'text', (col) => col.notNull())
    .addColumn('mime_type', 'text', (col) => col.notNull())
    .addColumn('file_size', 'integer', (col) => col.notNull())
    .addColumn('sha256', 'text', (col) => col.notNull())
    .addColumn('storage_path', 'text', (col) => col.notNull())
    // pending, processing, ready or failed
    .addColumn('status', 'text', (col) => col.notNull().defaultTo('pending'))
    .addColumn('error', 'text')
    .addColumn('summary', 'text')
    .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint('one_number_per_document', ['document_id', 'version_no'])
    .execute();

  await db.schema
    .alterTable('documents')
    .addForeignKeyConstraint(
      'documents_active_version_fk',
      ['active_version_id'],
      'document_versions',
      ['id'],
    )
    .onDelete('set null')
    .execute();

  // small pieces of a document's text, used for search
  await db.schema
    .createTable('chunks')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('version_id', 'uuid', (col) =>
      col.notNull().references('document_versions.id').onDelete('cascade'),
    )
    .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
    .addColumn('chunk_index', 'integer', (col) => col.notNull())
    .addColumn('page_number', 'integer')
    .addColumn('content', 'text', (col) => col.notNull())
    // 768 = size of the bge-base-en-v1.5 embedding
    .addColumn('embedding', sql`vector(768)`, (col) => col.notNull())
    // filled by Postgres itself, used for keyword search
    .addColumn('search_text', sql`tsvector`, (col) =>
      col.generatedAlwaysAs(sql`to_tsvector('english', content)`).stored(),
    )
    .execute();

  // indexes make search fast
  await sql`CREATE INDEX chunks_embedding_index ON chunks USING hnsw (embedding vector_cosine_ops)`.execute(
    db,
  );
  await sql`CREATE INDEX chunks_search_text_index ON chunks USING gin (search_text)`.execute(db);

  // each user has one chat history
  await db.schema
    .createTable('messages')
    .addColumn('id', 'uuid', (col) => col.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('user_id', 'uuid', (col) => col.notNull().references('users.id').onDelete('cascade'))
    // user or assistant
    .addColumn('role', 'text', (col) => col.notNull())
    .addColumn('content', 'text', (col) => col.notNull())
    .addColumn('created_at', 'timestamptz', (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // which chunks (sources) an answer was based on
  await db.schema
    .createTable('message_sources')
    .addColumn('message_id', 'uuid', (col) =>
      col.notNull().references('messages.id').onDelete('cascade'),
    )
    .addColumn('chunk_id', 'uuid', (col) =>
      col.notNull().references('chunks.id').onDelete('cascade'),
    )
    // the [1], [2] number shown in the answer
    .addColumn('number', 'integer', (col) => col.notNull())
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable('documents').dropConstraint('documents_active_version_fk').execute();

  await db.schema.dropTable('message_sources').execute();
  await db.schema.dropTable('messages').execute();
  await db.schema.dropTable('chunks').execute();
  await db.schema.dropTable('document_versions').execute();
  await db.schema.dropTable('documents').execute();
  await db.schema.dropTable('users').execute();
}
