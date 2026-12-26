export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function describe(error) {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map((field) =>
      field.name === 'CastError' ? `Invalid ${field.path}` : field.message,
    );
    return [400, messages.join('. ')];
  }
  if (error.name === 'CastError' && error.kind === 'ObjectId') return [404, 'Incident not found'];
  if (error.name === 'VersionError') {
    return [409, 'The incident was changed by someone else. Reload and try again.'];
  }
  if (error.type === 'entity.parse.failed') return [400, 'Malformed JSON'];
  if (error.status >= 400 && error.status < 500) return [error.status, error.message];
  return [500, 'Something went wrong'];
}

// Express recognises an error handler by its four parameters.
export default function errorHandler(error, req, res, next) {
  const [status, message] = describe(error);
  if (status === 500) console.error(error);
  res.status(status).json({ error: message });
}
