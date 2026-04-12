import { Bubble, BubbleType, BUBBLE_COLORS, Projectile } from './types';

export const GRID_WIDTH = 10;
export const GRID_HEIGHT = 15;
export const BUBBLE_RADIUS = 20;
export const BUBBLE_DIAMETER = BUBBLE_RADIUS * 2;
export const ROW_HEIGHT = Math.sqrt(3) * BUBBLE_RADIUS;

export function getBubblePosition(row: number, col: number) {
  const x = col * BUBBLE_DIAMETER + (row % 2 === 0 ? BUBBLE_RADIUS : BUBBLE_DIAMETER);
  const y = row * ROW_HEIGHT + BUBBLE_RADIUS;
  return { x, y };
}

export function createInitialGrid(level: number): Bubble[] {
  const bubbles: Bubble[] = [];
  const rowsToFill = Math.min(6 + Math.floor(level / 5), 10);
  
  for (let r = 0; r < rowsToFill; r++) {
    for (let c = 0; c < (r % 2 === 0 ? GRID_WIDTH : GRID_WIDTH - 1); c++) {
      let type: BubbleType = BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
      if (level > 3 && Math.random() < 0.05) type = 'rock';
      
      const { x, y } = getBubblePosition(r, c);
      bubbles.push({
        id: `b-${r}-${c}-${Date.now()}-${Math.random()}`,
        type,
        row: r,
        col: c,
        x,
        y
      });
    }
  }
  return bubbles;
}

export function findNeighbors(row: number, col: number, bubbles: Bubble[]) {
  const neighbors: { row: number; col: number }[] = [];
  const isEven = row % 2 === 0;
  
  const potential = isEven 
    ? [
        { r: row - 1, c: col - 1 }, { r: row - 1, c: col },
        { r: row, c: col - 1 }, { r: row, c: col + 1 },
        { r: row + 1, c: col - 1 }, { r: row + 1, c: col }
      ]
    : [
        { r: row - 1, c: col }, { r: row - 1, c: col + 1 },
        { r: row, c: col - 1 }, { r: row, c: col + 1 },
        { r: row + 1, c: col }, { r: row + 1, c: col + 1 }
      ];

  return potential.filter(p => bubbles.some(b => b.row === p.r && b.col === p.c));
}

export function findMatchingCluster(bubble: Bubble, bubbles: Bubble[]): Bubble[] {
  if (bubble.type === 'rock') return [bubble];
  
  // For rainbow bubbles, we pick the first color they touch as the match color
  let matchType = bubble.type;
  if (matchType === 'rainbow') {
    const neighbors = findNeighbors(bubble.row, bubble.col, bubbles);
    const adjacentColors = neighbors
      .map(n => bubbles.find(b => b.row === n.row && b.col === n.col)?.type)
      .filter(t => t && BUBBLE_COLORS.includes(t as any));
    if (adjacentColors.length > 0) {
      matchType = adjacentColors[0] as BubbleType;
    } else {
      return [bubble]; // Just the rainbow bubble itself if it touches nothing matching
    }
  }

  const cluster: Bubble[] = [bubble];
  const queue: Bubble[] = [bubble];
  const visited = new Set<string>([bubble.id]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighborsCoords = findNeighbors(current.row, current.col, bubbles);
    
    for (const n of neighborsCoords) {
      const neighborBubble = bubbles.find(b => b.row === n.row && b.col === n.col);
      if (neighborBubble && !visited.has(neighborBubble.id)) {
        // Rainbow matches anything, or regular match
        if (neighborBubble.type === matchType || neighborBubble.type === 'rainbow') {
          visited.add(neighborBubble.id);
          cluster.push(neighborBubble);
          queue.push(neighborBubble);
        }
      }
    }
  }
  return cluster;
}

export function findFloatingBubbles(bubbles: Bubble[]): Bubble[] {
  const connectedToTop = new Set<string>();
  const queue: Bubble[] = bubbles.filter(b => b.row === 0);
  
  queue.forEach(b => connectedToTop.add(b.id));

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const neighborsCoords = findNeighbors(current.row, current.col, bubbles);
    for (const coord of neighborsCoords) {
      const neighbor = bubbles.find(b => b.row === coord.row && b.col === coord.col);
      if (neighbor && !connectedToTop.has(neighbor.id)) {
        connectedToTop.add(neighbor.id);
        queue.push(neighbor);
      }
    }
  }

  return bubbles.filter(b => !connectedToTop.has(b.id));
}

export function getExplosionCluster(center: Bubble, bubbles: Bubble[], radius: number = 2): Bubble[] {
  const cluster: Bubble[] = [];
  for (const b of bubbles) {
    const dist = Math.hypot(b.x - center.x, b.y - center.y);
    if (dist < radius * BUBBLE_DIAMETER) {
      cluster.push(b);
    }
  }
  return cluster;
}

export function getRandomColor(): BubbleType {
  return BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
}
