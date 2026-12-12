import 'dotenv/config';
import { createApp } from './app.js';
import { seedDatabaseIfEmpty } from './seed.js';

const PORT = Number(process.env.PORT) || 4000;
const DB_PATH = process.env.DB_PATH || './data/event_booking.db';

async function startServer(): Promise<void> {
  await seedDatabaseIfEmpty(DB_PATH);
  const { app, close } = createApp(DB_PATH);

  const server = app.listen(PORT, () => {
    console.log(`Event Ticket Booking API running on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
