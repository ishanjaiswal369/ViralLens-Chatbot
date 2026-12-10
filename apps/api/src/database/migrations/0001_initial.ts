import { Knex } from 'knex';

// up() creates the tables. down() removes them.
// onDelete('CASCADE') means: delete the parent and its children are deleted too.
export async function up(knex: Knex) {
  // pgvector lets Postgres store and search embeddings
  await knex.raw('CREATE EXTENSION IF NOT EXISTS vector');

  const uuid = knex.raw('gen_random_uuid()');

  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(uuid);
    table.text('email').notNullable().unique();
    table.text('password_hash').notNullable();
  });

  await knex.schema.createTable('documents', (table) => {
    table.uuid('id').primary().defaultTo(uuid);
    table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE');
    table.text('title').notNullable();
    // the version used for answering questions (linked below)
    table.uuid('active_version_id');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  // one row for every uploaded file
  await knex.schema.createTable('document_versions', (table) => {
    table.uuid('id').primary().defaultTo(uuid);
    table.uuid('document_id').notNullable().references('documents.id').onDelete('CASCADE');
    table.integer('version_no').notNullable();
    table.text('mime_type').notNullable();
    table.text('sha256').notNullable();
    table.text('storage_path').notNullable();
    // pending, processing, ready or failed
    table.text('status').notNullable().defaultTo('pending');
    table.text('error');
    table.text('summary');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.unique(['document_id', 'version_no']);
  });

  await knex.schema.alterTable('documents', (table) => {
    table.foreign('active_version_id').references('document_versions.id').onDelete('SET NULL');
  });

  // small pieces of a document's text, used for search
  await knex.schema.createTable('chunks', (table) => {
    table.uuid('id').primary().defaultTo(uuid);
    table.uuid('version_id').notNullable().references('document_versions.id').onDelete('CASCADE');
    table.integer('page_number');
    table.text('content').notNullable();
    // 768 = size of the bge-base-en-v1.5 embedding
    table.specificType('embedding', 'vector(768)').notNullable();
    // filled by Postgres itself, used for keyword search
    table.specificType(
      'search_text',
      "tsvector GENERATED ALWAYS AS (to_tsvector('english', content)) STORED",
    );
  });

  // indexes make search fast
  await knex.raw(
    'CREATE INDEX chunks_embedding_index ON chunks USING hnsw (embedding vector_cosine_ops)',
  );
  await knex.raw('CREATE INDEX chunks_search_text_index ON chunks USING gin (search_text)');

  // each user has one chat history
  await knex.schema.createTable('messages', (table) => {
    table.uuid('id').primary().defaultTo(uuid);
    table.uuid('user_id').notNullable().references('users.id').onDelete('CASCADE');
    // user or assistant
    table.text('role').notNullable();
    table.text('content').notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
  });

  // which chunks (sources) an answer was based on
  await knex.schema.createTable('message_sources', (table) => {
    table.uuid('message_id').notNullable().references('messages.id').onDelete('CASCADE');
    table.uuid('chunk_id').notNullable().references('chunks.id').onDelete('CASCADE');
    // the [1], [2] number shown in the answer
    table.integer('number').notNullable();
    table.primary(['message_id', 'number']);
  });
}

export async function down(knex: Knex) {
  await knex.schema.alterTable('documents', (table) => {
    table.dropForeign('active_version_id');
  });

  await knex.schema.dropTable('message_sources');
  await knex.schema.dropTable('messages');
  await knex.schema.dropTable('chunks');
  await knex.schema.dropTable('document_versions');
  await knex.schema.dropTable('documents');
  await knex.schema.dropTable('users');
}
