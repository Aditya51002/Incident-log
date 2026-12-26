import express from 'express';
import errorHandler, { httpError } from './errorHandler.js';
import incidentRoutes from './routes/incidents.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use((req, res, next) => {
  req.body ??= {};
  next();
});
app.use('/api/incidents', incidentRoutes);
app.use(() => {
  throw httpError(404, 'Route not found');
});
app.use(errorHandler);

export default app;
