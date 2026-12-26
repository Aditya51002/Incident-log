export const STATUSES = ['Open', 'Investigating', 'Resolved'];

export function canChangeStatus(from, to) {
  // Without the includes check an unknown "from" (index -1) could move to Open (index 0).
  return STATUSES.includes(from) && STATUSES.indexOf(to) === STATUSES.indexOf(from) + 1;
}
