export const enabled = true
export const listViews = (db, user) =>
  db.prepare('SELECT name,filter FROM views WHERE owner=? ORDER BY name').all(user)
