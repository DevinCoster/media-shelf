# Media Shelf

A personal media showcase app for collecting and displaying books, movies, TV shows, games, and music. Features a public browsable shelf and a password-protected admin panel for managing your collection.

![The Black Library](https://github.com/DevinCoster/media-shelf/blob/main/Screenshot%202026-03-18%20162921.png)

## Features

- **Public shelf** — browse your collection with category filters, search, and sort options
- **Best of All Time** — auto-curated top-rated item per category
- **Admin panel** — add, edit, and delete items with password protection
- **Auto-fill lookup** — fetch metadata and cover art from TMDB, RAWG, Google Books, and iTunes
- **Cover art** — upload images or use external URLs
- **Ratings** — rate items 0–10 in 0.5 increments

## Tech Stack

- **Backend**: Node.js 18+, Express, SQLite (native `node:sqlite`)
- **Frontend**: Vanilla JS, HTML5, CSS3
- **External APIs**: TMDB (movies/TV), RAWG (games), Google Books, iTunes

## Getting Started

### Prerequisites

- Node.js 18 or higher

### Installation

```bash
npm install
```

### Configuration

Copy the example env file and edit it:

```bash
cp .env.example .env
```

| Variable         | Required | Default        | Description                          |
|------------------|----------|----------------|--------------------------------------|
| `ADMIN_PASSWORD` | Yes      | `admin123`     | Password for the admin panel         |
| `PORT`           | No       | `3000`         | Port to run the server on            |
| `DB_PATH`        | No       | `./data/media.db` | Path to the SQLite database file  |
| `TMDB_API_KEY`   | No       | —              | [TMDB](https://www.themoviedb.org/settings/api) key for movie/TV lookup |
| `RAWG_API_KEY`   | No       | —              | [RAWG](https://rawg.io/apidocs) key for game lookup |

> Google Books and iTunes lookup work without API keys.

### Running

```bash
# Production
npm start

# Development (auto-reload on file changes)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the public shelf.
Open [http://localhost:3000/admin.html](http://localhost:3000/admin.html) for the admin panel.

## API Reference

### Public

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/media` | List all media items |
| `GET` | `/api/media/:id` | Get a single item |
| `GET` | `/api/lookup?title=&category=` | Auto-fill lookup from external APIs |

### Admin (requires `x-admin-token` header)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth` | Authenticate and receive a token |
| `POST` | `/api/media` | Create a new media item |
| `PUT` | `/api/media/:id` | Update a media item |
| `DELETE` | `/api/media/:id` | Delete a media item |
| `POST` | `/api/upload` | Upload a cover image (multipart/form-data) |

### Authentication

```http
POST /api/auth
Content-Type: application/json

{ "password": "your-admin-password" }
```

Returns `{ "token": "<hmac-token>" }`. Pass the token in subsequent requests as `x-admin-token`.

## Database Schema

The SQLite database is created automatically at startup.

```sql
CREATE TABLE media (
  id         INTEGER  PRIMARY KEY AUTOINCREMENT,
  title      TEXT     NOT NULL,
  category   TEXT     NOT NULL,  -- Movies | TV Shows | Books | Video Games | Music
  cover_url  TEXT,
  thoughts   TEXT,
  rating     REAL,
  creator    TEXT,
  year       INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Project Structure

```
media-shelf/
├── server.js          # Express server, API routes, DB setup
├── .env.example       # Environment variable template
├── data/
│   └── media.db       # SQLite database (auto-created)
└── public/
    ├── index.html     # Public shelf page
    ├── admin.html     # Admin panel page
    ├── app.js         # Public shelf logic
    ├── admin.js       # Admin panel logic
    ├── style.css      # Public styles
    ├── admin.css      # Admin styles
    ├── placeholder.svg
    └── uploads/       # Uploaded cover images
```
