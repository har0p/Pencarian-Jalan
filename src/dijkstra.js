class PriorityQueue {
  constructor() { this.heap = [] }
  push(item) { this.heap.push(item); this._bubbleUp(this.heap.length - 1) }
  pop() {
    const top = this.heap[0]
    const last = this.heap.pop()
    if (this.heap.length > 0) { this.heap[0] = last; this._sinkDown(0) }
    return top
  }
  get size() { return this.heap.length }
  _bubbleUp(i) {
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2)
      if (this.heap[parent].f <= this.heap[i].f) break
      ;[this.heap[parent], this.heap[i]] = [this.heap[i], this.heap[parent]]
      i = parent
    }
  }
  _sinkDown(i) {
    const n = this.heap.length
    while (true) {
      let smallest = i
      const l = 2 * i + 1, r = 2 * i + 2
      if (l < n && this.heap[l].f < this.heap[smallest].f) smallest = l
      if (r < n && this.heap[r].f < this.heap[smallest].f) smallest = r
      if (smallest === i) break
      ;[this.heap[smallest], this.heap[i]] = [this.heap[i], this.heap[smallest]]
      i = smallest
    }
  }
}

function heuristic(a, b) {
  const R = 6371000
  const dLat = (b.lat - a.lat) * Math.PI / 180
  const dLon = (b.lon - a.lon) * Math.PI / 180
  const lat1 = a.lat * Math.PI / 180
  const lat2 = b.lat * Math.PI / 180
  const x = Math.sin(dLat/2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon/2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}

export function buildGraph(nodes, edges) {
  const nodeMap = {}
  for (const n of nodes) nodeMap[n.id] = n
  const adj = {}
  for (const n of nodes) adj[n.id] = []
  for (const e of edges) {
    adj[e.source].push({ id: e.target, weight: e.weight })
    adj[e.target].push({ id: e.source, weight: e.weight })
  }
  return { nodeMap, adj }
}

export function findNearest(nodes, lat, lon) {
  let nearest = null, minDist = Infinity
  for (const node of nodes) {
    const d = (node.lat - lat) ** 2 + (node.lon - lon) ** 2
    if (d < minDist) { minDist = d; nearest = node }
  }
  return nearest
}

export function astar(nodeMap, adj, startId, endId) {
  const endNode = nodeMap[endId]
  const gScore = { [startId]: 0 }
  const prev = {}
  const visited = new Set()
  const pq = new PriorityQueue()
  pq.push({ id: startId, f: heuristic(nodeMap[startId], endNode) })

  while (pq.size > 0) {
    const { id: current } = pq.pop()
    if (current === endId) break
    if (visited.has(current)) continue
    visited.add(current)
    for (const neighbor of (adj[current] || [])) {
      if (visited.has(neighbor.id)) continue
      const tentativeG = gScore[current] + neighbor.weight
      if (tentativeG < (gScore[neighbor.id] ?? Infinity)) {
        prev[neighbor.id] = current
        gScore[neighbor.id] = tentativeG
        pq.push({ id: neighbor.id, f: tentativeG + heuristic(nodeMap[neighbor.id], endNode) })
      }
    }
  }

  const path = []
  let cur = endId
  while (cur) { path.unshift(cur); cur = prev[cur] }
  if (path[0] !== startId) return null
  return { path, distance: gScore[endId] }
}

export function dijkstra(nodeMap, adj, startId, endId) {
  const dist = { [startId]: 0 }
  const prev = {}
  const visited = new Set()
  const pq = new PriorityQueue()
  pq.push({ id: startId, f: 0 })

  while (pq.size > 0) {
    const { id: current } = pq.pop()
    if (current === endId) break
    if (visited.has(current)) continue
    visited.add(current)
    for (const neighbor of (adj[current] || [])) {
      if (visited.has(neighbor.id)) continue
      const tentativeDist = dist[current] + neighbor.weight
      if (tentativeDist < (dist[neighbor.id] ?? Infinity)) {
        prev[neighbor.id] = current
        dist[neighbor.id] = tentativeDist
        pq.push({ id: neighbor.id, f: tentativeDist })
      }
    }
  }

  const path = []
  let cur = endId
  while (cur) { path.unshift(cur); cur = prev[cur] }
  if (path[0] !== startId) return null
  return { path, distance: dist[endId] }
}