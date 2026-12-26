import { httpError } from '../errorHandler.js';
import Incident, { SEVERITIES } from '../models/Incident.js';
import { STATUSES, canChangeStatus } from '../statusRules.js';

// Only these fields are read from the request, so status, resolvedAt and timeline cannot be forged.
const CREATE_FIELDS = ['title', 'service', 'severity', 'description', 'assignee'];
const EDIT_FIELDS = [...CREATE_FIELDS, 'rootCause'];

function pick(body, fields) {
  return Object.fromEntries(fields.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]));
}

async function findIncident(id) {
  const incident = await Incident.findById(id);
  if (!incident) throw httpError(404, 'Incident not found');
  return incident;
}

export async function createIncident(req, res) {
  const incident = await Incident.create(pick(req.body, CREATE_FIELDS));
  res.status(201).json(incident);
}

export async function listIncidents(req, res) {
  const filter = {};
  for (const [name, allowed] of [['status', STATUSES], ['severity', SEVERITIES]]) {
    const value = req.query[name];
    if (value === undefined) continue;
    if (!allowed.includes(value)) throw httpError(400, `Invalid ${name} filter`);
    filter[name] = value;
  }
  res.json(await Incident.find(filter).sort({ createdAt: -1, _id: -1 }));
}

export async function getStats(req, res) {
  const unresolved = await Incident.aggregate([
    { $match: { status: { $ne: 'Resolved' } } },
    { $group: { _id: '$severity', count: { $sum: 1 } } },
  ]);
  const [resolved] = await Incident.aggregate([
    { $match: { status: 'Resolved' } },
    { $group: { _id: null, averageMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } },
  ]);

  const openBySeverity = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0]));
  for (const { _id, count } of unresolved) openBySeverity[_id] = count;

  res.json({ openBySeverity, averageResolveMs: resolved?.averageMs ?? null });
}

export async function getIncident(req, res) {
  res.json(await findIncident(req.params.id));
}

export async function updateIncident(req, res) {
  const incident = await findIncident(req.params.id);
  incident.set(pick(req.body, EDIT_FIELDS));
  res.json(await incident.save());
}

export async function addNote(req, res) {
  const incident = await findIncident(req.params.id);
  incident.timeline.push({ text: req.body.text });
  res.status(201).json(await incident.save());
}

export async function changeStatus(req, res) {
  const incident = await findIncident(req.params.id);
  const { status, rootCause } = req.body;
  if (!STATUSES.includes(status)) throw httpError(400, `Status must be one of: ${STATUSES.join(', ')}`);
  if (!canChangeStatus(incident.status, status)) {
    throw httpError(400, `Cannot change status from ${incident.status} to ${status}`);
  }

  incident.status = status;
  if (status === 'Resolved') incident.resolvedAt = new Date();
  if (rootCause !== undefined) incident.rootCause = rootCause;
  res.json(await incident.save());
}
