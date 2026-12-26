import mongoose from 'mongoose';
import { STATUSES } from '../statusRules.js';

export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

const text = (label, max) => ({
  type: String,
  trim: true,
  maxlength: [max, `${label} must be ${max} characters or fewer`],
});

const requiredText = (label, max) => ({ ...text(label, max), required: [true, `${label} is required`] });

// The setter keeps an explicit null from replacing the "" default.
const optionalText = (label, max) => ({ ...text(label, max), default: '', set: (value) => value ?? '' });

const noteSchema = new mongoose.Schema({
  text: requiredText('Note text', 2000),
  createdAt: { type: Date, default: Date.now },
});

const incidentSchema = new mongoose.Schema(
  {
    title: requiredText('Title', 120),
    service: requiredText('Service', 80),
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: { values: SEVERITIES, message: `Severity must be one of: ${SEVERITIES.join(', ')}` },
    },
    description: optionalText('Description', 2000),
    assignee: optionalText('Assignee', 80),
    status: { type: String, enum: STATUSES, default: 'Open' },
    rootCause: {
      ...optionalText('Root cause', 2000),
      // Covers both "cannot resolve without it" and "cannot empty it afterwards".
      required: [
        function () {
          return this.status === 'Resolved';
        },
        'Root cause is required for a resolved incident',
      ],
    },
    resolvedAt: { type: Date, default: null },
    timeline: [noteSchema],
  },
  { timestamps: true, optimisticConcurrency: true, toJSON: { versionKey: false } },
);

export default mongoose.model('Incident', incidentSchema);
