import * as initial from './migrations/0001_initial.js';

// add every new migration file to this list
const migrations = {
  '0001_initial': initial,
};

type Name = keyof typeof migrations;

// tells Knex where to find the migrations
export const migrationConfig = {
  migrationSource: {
    getMigrations: async () => Object.keys(migrations) as Name[],
    getMigrationName: (name: Name) => name,
    getMigration: async (name: Name) => migrations[name],
  },
};
