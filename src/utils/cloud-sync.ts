export function mergeRemoteWithLocal<T extends { id: string }>(remote: T[], local: T[]) {
  const merged = new Map(remote.map(item => [item.id, item]))
  local.forEach(item => { if (!merged.has(item.id)) merged.set(item.id, item) })
  return [...merged.values()]
}
