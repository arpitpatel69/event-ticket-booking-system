# StagePass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** following a clean **Red-Green-Refactor** workflow. Users can browse upcoming live events, search and filter by multiple criteria, book tickets with real-time atomic seat deduction, and cancel upcoming bookings. Administrators can create, update, and delete events, and manage seat inventory.

---

## Architecture & Tech Stack

### Backend (`/backend`)
- **Runtime & Language:** Node.js (v24+), TypeScript
- **Framework:** Express.js (RESTful API)
- **Database:** Persistent file-backed SQLite via built-in `node:sqlite` (`DatabaseSync` with WAL mode, foreign keys enabled, and `BEGIN IMMEDIATE` transactions for atomic seat booking and cancellation)
- **Authentication & Security:** JWT (`jsonwebtoken`) Bearer tokens, `bcryptjs` password hashing, role-based access control (`user` / `admin`)
- **Testing:** Vitest + Supertest + `@vitest/coverage-v8`

### Frontend (`/frontend`)
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS + Lucide Icons
- **Testing:** Vitest + React Testing Library + `@testing-library/user-event` + jsdom

### Layering & SOLID Design
- **Routes (`src/routes/`)**: Thin HTTP transport handlers mapping requests/responses and attaching auth/admin middleware.
- **Services (`src/services/`)**: Business validation and domain orchestration (`AuthService`, `EventService`, `BookingService`).
- **Repositories (`src/repositories/`)**: SQLite persistence and atomic transaction boundaries (`UserRepository`, `EventRepository`, `BookingRepository`).
- **Errors (`src/errors/AppError.ts`)**: Typed domain errors (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`) handled centrally in `errorHandler.ts`.

---

## Business Rules Enforced

1. **Unique Event Code**: Case-insensitive uniqueness on `eventCode` (`COLLATE NOCASE`). Creating or updating an event with another event's code returns `409 Conflict`.
2. **Ticket Count Validation**: `tickets` must be a whole integer $\ge 1$ and $\le \text{seatsAvailable}$. Invalid requests return `400`/`409` and never mutate seat inventory.
3. **No Past Events**: Events whose `dateTime` has already passed cannot be booked (`400 Bad Request`).
4. **Immutable Booking Pricing**: Every booking stores `userId`, `eventId`, `tickets`, `totalPrice` (computed from the event's `ticketPrice` at booking time), `bookedAt`, and `status` (`confirmed` or `cancelled`).
5. **Owner-Only Pre-Event Cancellation**: Only the user who created a booking may cancel it (`403 Forbidden` for others, including admins), only before the event starts (`400 Bad Request` once started), and a booking cannot be cancelled twice (`409 Conflict`). Cancelling atomically marks the booking `cancelled` and returns `tickets` to `seatsAvailable`.

---

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`user` role by default; `admin` only with valid `ADMIN_INVITE_CODE`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT token |
| `GET` | `/api/events` | Protected | List all upcoming events sorted by `dateTime` ascending |
| `GET` | `/api/events/search` | Protected | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create a new event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/book` | Protected | Book `{ "tickets": N }` tickets atomically |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": N }` seats to an event |
| `GET` | `/api/bookings/me` | Protected | Retrieve logged-in user's bookings with event metadata |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel a confirmed booking before event start and restore seats |

---

## Setup & Running Locally

### Prerequisites
- **Node.js** v22.5+ or v24+ (required for built-in `node:sqlite`)
- **npm** v10+

### 1. Install Dependencies
From the repository root:
```bash
npm run install:all
```

### 2. Configure Environment (Optional)
Create `backend/.env` from `backend/.env.example` if you want custom settings (sensible defaults are provided):
```env
PORT=4000
JWT_SECRET=dev-super-secret-change-in-production
DB_PATH=./data/event_booking.db
ADMIN_INVITE_CODE=ADMIN2026
```

### 3. Run the Application (One Command)
From the repository root, start both Backend (`http://localhost:4000`) and Frontend (`http://localhost:5173`) together:
```bash
npm run dev
```

Or run them in separate terminals:
```bash
npm run dev:backend
npm run dev:frontend
```

On startup, if the SQLite database (`backend/data/event_booking.db`) is empty, it automatically seeds demo accounts and 6 sample events:
- **Demo Member:** `user@eventhub.com` / `User@123`
- **Demo Admin:** `admin@eventhub.com` / `Admin@123`

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:4000`.

---

## Screenshots

### 1. Authentication (Sign In & Registration with Quick Demo Access)
![Authentication Screen](docs/screenshots/01-auth-login.png)

### 2. Upcoming Events Dashboard & Multi-Criteria Search
![Events Dashboard](docs/screenshots/02-events-dashboard.png)

### 3. Ticket Booking Modal with Live Total Calculation
![Booking Modal](docs/screenshots/03-booking-modal.png)

### 4. My Bookings & Ticket Cancellation
![My Bookings Page](docs/screenshots/04-my-bookings.png)

### 5. Admin Console (Create, Edit, Delete Events & Add Seats)
![Admin Console](docs/screenshots/05-admin-console.png)

---

## Test Report

Run all backend and frontend tests from the repository root:
```bash
npm test
```

### Backend Test Suite (`vitest run --coverage`)
- **Test Files:** `3 passed (3)` (`tests/auth.test.ts`, `tests/events.test.ts`, `tests/bookings.test.ts`)
- **Tests:** `35 passed (35)`
- **Coverage Summary (v8):**
  - **All files:** `92.33%` Statements | `80.33%` Branches | `97.10%` Functions | `92.33%` Lines
  - `src/services/authService.ts`: `100%` Statements | `100%` Functions
  - `src/services/bookingService.ts`: `100%` Statements | `100%` Functions
  - `src/errors/AppError.ts`: `100%` Statements | `100%` Functions

### Frontend Test Suite (`vitest run`)
- **Test Files:** `1 passed (1)` (`tests/App.test.tsx`)
- **Tests:** `4 passed (4)`
  - Login & registration flow and role-based navigation visibility
  - Disabled `Book` buttons for sold-out and already-started events, plus interactive ticket booking modal
  - Search/filter dispatch to `/api/events/search` and booking cancellation in My Bookings
  - Admin Console event creation and inventory management

### Production Build Verification
- Backend `tsc`: **Passed (0 errors)**
- Frontend `tsc && vite build`: **Passed (`dist/` bundle built cleanly)**

---

## My AI Usage

### AI Tools Used
- **Google Antigravity (Gemini)**: Used as an agentic pair-programming assistant throughout the project lifecycle.

### How I Used AI
1. **Architecture & Schema Design**: Collaborated with Antigravity to structure a layered Express + TypeScript backend (`routes` -> `services` -> `repositories`) backed by persistent `node:sqlite` with `BEGIN IMMEDIATE` ACID transactions to prevent seat-overbooking race conditions.
2. **Test-Driven Development (Red-Green-Refactor)**: Instructed Antigravity to write failing integration test suites first (`auth.test.ts`, `events.test.ts`, `bookings.test.ts`, and `App.test.tsx`), verify the RED test failures, implement the minimal passing code (GREEN), and then extract shared helpers (`src/db/mappers.ts`) in dedicated REFACTOR commits.
3. **Frontend Implementation**: Used Antigravity to scaffold the React + Tailwind CSS SPA components (`AuthScreen`, `EventsDashboard`, `BookModal`, `MyBookingsPage`, `AdminConsole`) and ARIA-compliant interactive controls.
4. **Verification & Visual QA**: Used Antigravity to run Vitest, TypeScript builds, and a headless Chrome Playwright script to capture and visually inspect live screenshots of every user flow.

### Reflection on Impact
Using an AI coding assistant accelerated boilerplate setup, TypeScript typing, and exhaustive edge-case test generation (such as historical price snapshotting, case-insensitive event code collisions, and double-cancellation guards). At the same time, strict TDD gates and inspecting every test failure caught subtle issues immediately—such as TypeScript `SQLOutputValue` row casts, ARIA role collisions between tab toggles and submit buttons, and mock route ordering in frontend tests.
