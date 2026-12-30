export const enabled = true
export const listViews = (db: import('node:sqlite').DatabaseSync, user: string) =>
  db
    .prepare(
      'SELECT name,filter, status_views.owner IS NOT NULL AS isStatus FROM views LEFT JOIN status_views USING(owner,name) WHERE owner=? ORDER BY name',
    )
    .all(user)
    .map(({ isStatus, ...row }) => (isStatus ? { ...row, kind: 'status' } : row))
