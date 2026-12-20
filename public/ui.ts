export const paths = {
  grid: 'M3 4h4v16H3zM10 4h4v11h-4zM17 4h4v14h-4z',
  lines: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
  chat: 'M3 4h18v13H9l-6 4z',
  branch:
    'M6 3v12M18 9c0 6-12 1-12 7M9 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  loom: 'M3 10 10 3h5L3 15v-5Zm6 11H4L21 4v5Zm5 0 7-7v5l-2 2Z',
  thread: 'M12 2 22 8 12 14 2 8Z M2 12l10 6 10-6M2 16l10 6 10-6',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  plus: 'M5 12h14M12 5v14',
  save: 'M6 21V4q0-1 1-1h10q1 0 1 1v17l-6-4Z',
  edit: 'M4 16 17 3l4 4-13 13-5 1Zm10-10 4 4',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
  repo: 'M5 19V5q0-2 2-2h12v18H7a2 2 0 1 1 0-4h12M9 3v8l3-2 3 2V3',
  activity: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  scope: 'M4 5h16v16H4zM9 3h6v4H9zM8 12h8m-8 4h5',
  outcome: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-5 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 12h.1',
  exclusions: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6 6l12 12',
  criteria: 'M20 12v8H4V4h11M9 10l4 4 9-10',
  docs: 'M5 2h10l4 4v16H5zM14 2v6h5M9 12h6m-6 4h5',
  rollback: 'M3 5v6h6M3 11a9 9 0 1 1 3 8',
  check: 'M4 12l5 5L20 6',
  tag: 'M3 3h9l10 10-9 9L3 12ZM8 8h.1',
  priority: 'M5 18v-4m7 4V9m7 9V4',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 7 0 0 1 16 0',
}
export function icon(key: string) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  path.setAttribute('d', paths[key as keyof typeof paths] ?? '')
  svg.append(path)
  return svg
}
export function decorate() {
  for (const node of document.querySelectorAll('[data-icon]'))
    node.prepend(icon(node.getAttribute('data-icon') ?? ''))
}
