import { migrate } from 'postgres-migrations';
import path from 'path';
import 'dotenv/config';



const sql = {
  host: process.env.POSTGRES_HOST as string,
  port: Number(process.env.POSTGRES_PORT) as number,
  database: process.env.POSTGRES_DB as string,
  user: process.env.POSTGRES_USER as string,
  password: process.env.POSTGRES_PASSWORD as string,
};
async function runMigrations() {
  try {
    
    const migrationsDir = path.join(__dirname, '..', 'migrations');
    await migrate(sql, migrationsDir);
    console.log('Migrated successfully');
  } catch (err) {
    console.error('Migration error:', err);
  } 
}

runMigrations();
