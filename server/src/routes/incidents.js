import { Router } from 'express';
import {
  addNote,
  changeStatus,
  createIncident,
  getIncident,
  getStats,
  listIncidents,
  updateIncident,
} from '../controllers/incidents.js';

const router = Router();

router.post('/', createIncident);
router.get('/', listIncidents);
router.get('/stats', getStats); // must stay above /:id
router.get('/:id', getIncident);
router.patch('/:id', updateIncident);
router.post('/:id/notes', addNote);
router.patch('/:id/status', changeStatus);

export default router;
