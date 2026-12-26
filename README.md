# Incident Log

When a service breaks, the details get scattered across chats and calls. Later nobody remembers the cause or the fix, so the same problem returns.

Incident Log is one place where a small team records what broke, who is fixing it and how it was solved.

## Features

- Create and edit incidents with a title, service, severity, description and assignee
- Move an incident from Open to Investigating to Resolved
- Add timeline notes at any status
- Record the root cause, which is required to resolve an incident
- Filter the incident list by status and severity
- Dashboard with unresolved incidents by severity and the average time to resolve

## Technologies

- MongoDB with Mongoose
- Express 5 on Node.js
- React 19 with React Router, built with Vite
- Tests with `node:test` and `mongodb-memory-server`

## Architecture

```
React app (browser, port 5173)
        |  JSON over HTTP, /api/...   (Vite proxy in development)
        v
Express server (Node.js, port 5000)
  app.js -> routes -> controllers -> statusRules -> Incident model
  any error -> errorHandler
        |
        v
MongoDB (local or Atlas), "incidents" collection
```

```
server/
  .env.example              settings to copy into .env
  src/index.js              connects to MongoDB and starts the server
  src/app.js                builds the Express app
  src/statusRules.js        which status changes are allowed
  src/errorHandler.js       turns errors into status codes and messages
  src/routes/incidents.js   URLs
  src/controllers/incidents.js   what each request does
  src/models/Incident.js    database schema and validation
  test/                     tests
client/
  index.html
  vite.config.js            sends /api requests to the server
  src/main.jsx              starts React
  src/App.jsx               navigation and routes
  src/api.js                talks to the server
  src/index.css             all styles
  src/pages/                Dashboard, IncidentList, IncidentForm, IncidentDetail
```

## Setup

You need [Node.js](https://nodejs.org) 22 or newer (developed with 24), Git, and a MongoDB database (Atlas or local).

### 1. Get the code and install packages

```bash
git clone https://github.com/Aditya51002/Incident-log.git
cd Incident-log
npm install --prefix server
npm install --prefix client
```

### 2. Create a database with MongoDB Atlas

1. Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free cluster.
2. Under **Database Access**, add a database user with a password.
3. Under **Network Access**, add your current IP address.
4. On your cluster, click **Connect**, choose **Drivers** and copy the connection string.

If you run MongoDB on your own computer instead, your connection string is `mongodb://127.0.0.1:27017/incident-log`.

### 3. Configure the server

```bash
cp server/.env.example server/.env
```

Open `server/.env` and set `MONGO_URI` to your connection string. Replace the password placeholder, and put the database name `incident-log` after the host, like this:

```
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-address>/incident-log
PORT=5000
```

If your password contains characters such as `@`, `:`, `/` or `#`, [percent-encode](https://developer.mozilla.org/en-US/docs/Glossary/Percent-encoding) them. Never commit `server/.env`.

## How to run the app

Use two terminals, both starting in the project folder.

Terminal 1, the server:

```bash
cd server
npm run dev
```

Wait for `API running on http://localhost:5000`.

Terminal 2, the client:

```bash
cd client
npm run dev
```

Open <http://localhost:5173>.

Other scripts:

- `npm start` in `server` runs the server without restarting on file changes.
- `npm run build` in `client` creates a production build in `client/dist`.
- `npm run preview` in `client` serves that build at <http://localhost:4173>. The server must be running.

If you change `PORT`, change the proxy address in `client/vite.config.js` too.

## API

Base path: `/api/incidents`. Requests and responses use JSON.

| Method | Path | Body or query | Success |
|---|---|---|---|
| POST | `/` | `title`, `service`, `severity`, `description?`, `assignee?` | 201, incident |
| GET | `/` | `?status=` `?severity=`, both optional | 200, array, newest first |
| GET | `/stats` | none | 200, stats |
| GET | `/:id` | none | 200, incident |
| PATCH | `/:id` | any of `title`, `service`, `severity`, `description`, `assignee`, `rootCause` | 200, incident |
| POST | `/:id/notes` | `text` | 201, updated incident |
| PATCH | `/:id/status` | `status`, `rootCause?` | 200, incident |

Limits: `title` 120 characters; `service` and `assignee` 80; `description`, `rootCause` and note `text` 2000. Severity is `Low`, `Medium`, `High` or `Critical`.

Stats example (`averageResolveMs` is `null` when nothing is resolved):

```json
{
  "openBySeverity": { "Low": 0, "Medium": 2, "High": 1, "Critical": 0 },
  "averageResolveMs": 5400000
}
```

`openBySeverity` counts Open and Investigating incidents together.

Errors look like `{ "error": "Cannot change status from Open to Resolved" }`:

| Code | When |
|---|---|
| 400 | Missing or invalid field, invalid filter, blocked status change, missing root cause, malformed JSON |
| 404 | Unknown incident, malformed id, unknown route |
| 409 | The incident was changed by someone else at the same moment |
| 413 | The request body is too large (over 100 KB) |
| 500 | Anything unexpected; details are logged on the server only |

### Status rules

- A new incident is always Open.
- Status moves only Open → Investigating → Resolved. Skipping, going back and repeating are rejected.
- Resolving needs a root cause, saved earlier or sent with the request.
- The root cause of a Resolved incident can be edited but not emptied.
- The server sets `resolvedAt`. Create and edit ignore `status`, `resolvedAt` and `timeline`.
- Notes can be added at any status.
- Text containing only spaces counts as empty.

## How to run the tests

```bash
cd server
npm test
```

No database setup is needed. The first run downloads a temporary MongoDB, so it needs internet access and takes longer.

## Screenshots

**Dashboard:** unresolved incidents by severity and the average time to resolve.

![Dashboard with unresolved counts per severity](docs/screenshots/dashboard.png)

**Incident list:** all incidents, newest first, with status and severity filters.

![Incident list with four incidents and two filters](docs/screenshots/list.png)

**Incident details:** every field, the next status button and the timeline.

![Details of the Payments failing incident with two timeline notes](docs/screenshots/details.png)

## Known limitations

- There is no login. Anyone who can reach the app can view and edit incidents. The server accepts connections from this computer only.
- There is no pagination: the list loads every incident.
- There is no search, and incidents and notes cannot be deleted.
- The 409 check only catches saves made at the same moment. If two people edit the same field one after the other, the later save wins.
- Screens do not update by themselves. Reload to see other people's changes.
- The automated tests cover the server only.
- The app is not set up for deployment.
- There is no limit on the number of notes per incident, so a very large timeline could reach MongoDB's 16 MB document limit.

## AI development experience

I used Claude Code to build the base application from a specification I prepared with Claude's help. I used Code0 to plan, understand, test and review it.

### 1. Planning
Code0 drafted the first plan for the app. I reviewed it with Claude's help and corrected two things: the app needed its own repository, and a resolved incident could have lost its root cause. **Outcome:** both corrections are in the final app.

### 2. Understanding the code
Code0 traced how resolving an incident travels from React to MongoDB and back. **Verified** with a Playwright browser check: opening the form sent no request, a root cause of only spaces returned 400, and a valid one returned 200. **Outcome:** I can explain the full request path.

### 3. Finding test gaps
Code0 compared the README with the server code and found untested field limits and an untested invalid severity on edit. It added 4 tests. **Verified** by running the full test suite: 37 of 37 passed. **Outcome:** no bugs found, and better test coverage.

### 4. Security review
Code0 noticed that I had pasted real database details into `.env.example`, which Git tracks. I restored the file and changed the password. **Verified:** the Git history contains no real credentials. It also found that notes per incident are unlimited, which is now a known limitation.
