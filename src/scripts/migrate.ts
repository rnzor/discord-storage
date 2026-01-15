import fs from 'fs';
import path from 'path';
import { query, close, tx } from '../db';

const MIGRATIONS_DIR = path.join((process as any).cwd(), 'migrations');

const runMigrations = async () => {
  console.log('Running migrations...');

  try {
    // Ensure migrations table exists
    await query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name TEXT UNIQUE NOT NULL,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // Get applied migrations
    const { rows: appliedRows } = await query('SELECT name FROM migrations');
    const appliedMigrations = new Set(appliedRows.map((r: any) => r.name));

    if (!fs.existsSync(MIGRATIONS_DIR)) {
      console.log('No migrations directory found.');
      return;
    }

    // Get file migrations
    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter(f => f.endsWith('.sql'))
      .sort();

    let count = 0;
    for (const file of files) {
      if (!appliedMigrations.has(file)) {
        console.log(`Applying migration: ${file}`);
        const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
        
        await tx(async (client) => {
          await client.query(content);
          await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
        });
        
        console.log(`Applied: ${file}`);
        count++;
      }
    }

    console.log(`Migrations complete. Applied ${count} new migrations.`);
  } catch (err) {
    console.error('Migration failed:', err);
    (process as any).exit(1);
  } finally {
    await close();
  }
};

runMigrations();