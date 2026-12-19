export interface Cursor {
  id: string;
  created_at: string;
}

// IDs break ties when several rows share the same database timestamp.
export function before(cursor: Cursor) {
  return `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`;
}
