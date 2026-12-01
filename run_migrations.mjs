import { Client } from 'pg';
import fs from 'fs';

async function main() {
  const connectionString = 'postgres://postgres.qnvuobjoabkyxduiqhfd:ProIvoire2026_SecureDb!@db.qnvuobjoabkyxduiqhfd.supabase.co:5432/postgres?sslmode=require';
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    console.log('Connected to Supabase DB');
    
    const sql = fs.readFileSync('/tmp/all_migrations.sql', 'utf8');
    
    // Split on statements or execute as a single block?
    // Often it's safer to execute as a single block if pg supports it, which it does.
    console.log('Executing migrations...');
    await client.query(sql);
    console.log('Migrations executed successfully!');
    
  } catch (err) {
    console.error('Error running migrations', err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();