# PlanForge — AI Structured Goal Planner

PlanForge is a complete three-tier web application where users describe a goal, and an OpenAI-backed planner constructs a structured, trackable checklist with learning resources, saved directly to the database.

---

## Project Structure

- `/planforge-api` — Node.js (TypeScript + Express + Prisma ORM) backend API.
- `/planforge-ui` — React (TypeScript + Vite) frontend client.

---

## 1. Local Prerequisites

Make sure you have the following installed on your machine:
- **Node.js** (v18 or higher)
- **NPM**

---

## 2. Backend Setup (`planforge-api`)

1. Navigate to the backend directory:
   ```bash
   cd planforge-api
   ```

2. Open the `.env` file and configure:
   - `DATABASE_URL`: Set this to your Railway PostgreSQL connection string (e.g. `postgresql://postgres:your-pwd@your-railway-db.railway.app:5432/railway?schema=public`).
   - `OPENAI_API_KEY`: Set this to your OpenAI API key (e.g. `sk-proj-...`).

3. Run database migrations to initialize tables:
   ```bash
   npx prisma db push
   ```
   *Note: `db push` is perfect for development to sync the Prisma schema immediately with the Postgres instance without managing manual migrations files.*

4. Launch the local backend API server:
   ```bash
   npm run dev
   ```
   The API server will boot up at `http://localhost:3001`.

---

## 3. Frontend Setup (`planforge-ui`)

1. Navigate to the frontend directory:
   ```bash
   cd planforge-ui
   ```

2. Launch the Vite development server:
   ```bash
   npm run dev
   ```
   The React web client will spin up at `http://localhost:3000`.

---

## 4. Deploying to Railway

Both the frontend and backend are structured for 1-click deployments to **Railway**.

### Deploying the Backend API
1. Create a new service in Railway pointing to your repository.
2. Set the Root Directory to `planforge-api`.
3. Add the following environment variables:
   - `DATABASE_URL` (link it to your Railway Postgres database).
   - `OPENAI_API_KEY` (your secret key).
   - `PORT` (Railway will assign this automatically, e.g., `8080`).
4. Railway will automatically detect the Node.js project, run `npm run build` and start the server using `npm start`.

### Deploying the React UI
1. Create a new service in Railway pointing to the same repository.
2. Set the Root Directory to `planforge-ui`.
3. Railway will build it automatically. If hosting statically, set the build command to `npm run build` and server directory to `dist`.

---

## 5. Future iOS App Integration
The Node.js API endpoints are designed under standard REST guidelines:
- Auth uses JWT/Bearer Token checks in `Authorization: Bearer <token>` header, mapping to `User.externalAuthId` in the database.
- A future native iOS client can use standard HTTP requests (URLSession / Axios) to target the same endpoints, using the exact same request/response payloads:
  - `POST /api/plans` — Create custom roadmaps
  - `GET /api/plans` — Fetch tracking lists
  - `PATCH /api/plans/:id/items/:itemId` — Complete checkpoints
  - `POST /api/plans/:id/refine` — Ask OpenAI to rewrite/refine roadmap tasks
