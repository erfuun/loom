export const enabled = false
export const listViews = (db: import('node:sqlite').DatabaseSync, user: string) =>
  db.prepare('SELECT name,filter FROM views WHERE owner=? ORDER BY name').all(user)
