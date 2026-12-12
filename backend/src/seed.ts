import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { initializeDatabase } from './db/database.js';
import { UserRepository } from './repositories/userRepository.js';
import { EventRepository } from './repositories/eventRepository.js';

function daysFromNowIso(days: number, hour = 19): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

export async function seedDatabaseIfEmpty(
  dbPath = process.env.DB_PATH || './data/event_booking.db'
): Promise<void> {
  const db = initializeDatabase(dbPath);
  try {
    const userCountRow = db.prepare('SELECT COUNT(*) AS count FROM users').get() as {
      count: number;
    };
    const eventCountRow = db.prepare('SELECT COUNT(*) AS count FROM events').get() as {
      count: number;
    };

    const userRepo = new UserRepository(db);
    const eventRepo = new EventRepository(db);

    if (userCountRow.count === 0) {
      const now = new Date().toISOString();
      const adminHash = await bcrypt.hash('Admin@123', 10);
      const userHash = await bcrypt.hash('User@123', 10);

      userRepo.create({
        id: crypto.randomUUID(),
        name: 'EventHub Admin',
        email: 'admin@eventhub.com',
        passwordHash: adminHash,
        role: 'admin',
        createdAt: now
      });

      userRepo.create({
        id: crypto.randomUUID(),
        name: 'Alex Rivera',
        email: 'user@eventhub.com',
        passwordHash: userHash,
        role: 'user',
        createdAt: now
      });
    }

    if (eventCountRow.count === 0) {
      const now = new Date().toISOString();
      const sampleEvents = [
        {
          eventCode: 'CON-NEON-26',
          name: 'Neon Horizon Electronic Live',
          venue: 'Red Rocks Amphitheatre, CO',
          category: 'concert',
          dateTime: daysFromNowIso(7, 20),
          ticketPrice: 89.0,
          seatsAvailable: 140,
          description: 'An immersive synthwave & electronic live production under the stars.'
        },
        {
          eventCode: 'CONF-AI-26',
          name: 'FutureStack AI & Cloud Summit',
          venue: 'Moscone West, San Francisco',
          category: 'conference',
          dateTime: daysFromNowIso(14, 9),
          ticketPrice: 249.0,
          seatsAvailable: 320,
          description: 'Two days of architecture deep-dives, live engineering workshops, and keynotes.'
        },
        {
          eventCode: 'SPT-FINALS-26',
          name: 'Metro City Championship Finals',
          venue: 'Apex National Arena',
          category: 'sports',
          dateTime: daysFromNowIso(21, 18),
          ticketPrice: 125.0,
          seatsAvailable: 45,
          description: 'Season-deciding championship matchup with courtside fan experiences.'
        },
        {
          eventCode: 'THT-HAMLET-26',
          name: 'The Glass Symphony: Modern Theatre',
          venue: 'Royal Lyric Playhouse',
          category: 'theatre',
          dateTime: daysFromNowIso(10, 19),
          ticketPrice: 68.5,
          seatsAvailable: 8,
          description: 'Critically acclaimed ensemble performance blending live chamber strings and drama.'
        },
        {
          eventCode: 'CON-JAZZ-26',
          name: 'Midnight Blue Note Quartet',
          venue: 'Velvet Lounge, Chicago',
          category: 'concert',
          dateTime: daysFromNowIso(4, 21),
          ticketPrice: 54.0,
          seatsAvailable: 0,
          description: 'Intimate late-night acoustic jazz showcase (sold out — watch for cancellations!).'
        },
        {
          eventCode: 'CONF-DEV-26',
          name: 'Craftsmanship & TDD Guild',
          venue: 'Foundry Hall, Austin',
          category: 'conference',
          dateTime: daysFromNowIso(30, 10),
          ticketPrice: 149.0,
          seatsAvailable: 95,
          description: 'Hands-on katas, clean architecture clinics, and modern AI-augmented engineering.'
        }
      ];

      for (const evt of sampleEvents) {
        eventRepo.create({
          id: crypto.randomUUID(),
          ...evt,
          createdAt: now,
          updatedAt: now
        });
      }
    }
  } finally {
    db.close();
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}`) {
  seedDatabaseIfEmpty()
    .then(() => {
      console.log('Database seeded successfully.');
    })
    .catch((err) => {
      console.error('Failed to seed database:', err);
      process.exit(1);
    });
}
