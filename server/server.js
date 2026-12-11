import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

import connectDB from './config/database.js';

dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)) });

const { default: app } = await import('./app.js');
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`PipGuard server running on port ${PORT}`);
  });
};

startServer().catch((error) => {
  console.error('Server startup failed:', error.name || 'Error');
  process.exit(1);
});
