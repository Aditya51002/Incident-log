import mongoose from 'mongoose';
import app from './app.js';

const { MONGO_URI, PORT = 5000 } = process.env;

function exitWith(message) {
  console.error(message);
  process.exit(1);
}

if (!MONGO_URI) exitWith('MONGO_URI is missing. Add it to server/.env (see .env.example).');

try {
  await mongoose.connect(MONGO_URI);
} catch (error) {
  exitWith(`Could not connect to MongoDB: ${error.message}`);
}

// There is no login, so only this computer may reach the API.
app.listen(PORT, '127.0.0.1', (error) => {
  if (error) exitWith(`Could not start the server: ${error.message}`);
  console.log(`API running on http://localhost:${PORT}`);
});
