import { Bubble, BubbleType, BUBBLE_COLORS } from './types';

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
  const rowsToFill = Math.min(5 + Math.floor(level / 50), 12);
  const availableColorsCount = Math.min(3 + Math.floor(level / 100), 6);
  const currentColors = BUBBLE_COLORS.slice(0, availableColorsCount);
  const rockChance = level < 10 ? 0 : Math.min(0.02 + (level / 1500), 0.20);

  for (let r = 0; r < rowsToFill; r++) {
    const colsInRow = (r % 2 === 0 ? GRID_WIDTH : GRID_WIDTH - 1);
    for (let c = 0; c < colsInRow; c++) {
      const seed = Math.sin(level * 100 + r * 10 + c) * 10000;
      const randomValue = seed - Math.floor(seed);
      
      let type: BubbleType;
      if (randomValue < rockChance) {
        type = 'rock';
      } else {
        const colorIndex = Math.floor(randomValue * currentColors.length);
        type = currentColors[colorIndex];
      }
      
      const { x, y } = getBubblePosition(r, c);
      bubbles.push({
        id: `b-${r}-${c}-${level}-${Math.random().toString(36).substr(2, 9)}`,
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

  return potential.filter(p => bubbles.some(b => b.row === p.r && b.col === p.c && !b.isPopping && !b.isFalling));
}

export function findMatchingCluster(bubble: Bubble, bubbles: Bubble[]): Bubble[] {
  if (bubble.type === 'rock') return [];
  
  let matchType = bubble.type;
  if (matchType === 'rainbow') {
    const neighbors = findNeighbors(bubble.row, bubble.col, bubbles);
    const firstColor = neighbors
        .map(n => bubbles.find(b => b.row === n.r && b.col === n.c))
        .find(b => b && BUBBLE_COLORS.includes(b.type as any))?.type;
    
    if (firstColor) matchType = firstColor;
    else return [bubble];
  }

  const cluster: Bubble[] = [bubble];
  const queue: Bubble[] = [bubble];
  const visited = new Set<string>([bubble.id]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighborsCoords = findNeighbors(current.row, current.col, bubbles);
    
    for (const n of neighborsCoords) {
      const neighborBubble = bubbles.find(b => b.row === n.r && b.col === n.c);
      if (neighborBubble && !visited.has(neighborBubble.id)) {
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
  if (bubbles.length === 0) return [];
  const connectedToTop = new Set<string>();
  const topRows = bubbles.filter(b => b.row === 0);
  const queue: Bubble[] = [...topRows];
  
  topRows.forEach(b => connectedToTop.add(b.id));

  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const neighborsCoords = findNeighbors(current.row, current.col, bubbles);
    for (const coord of neighborsCoords) {
      const neighbor = bubbles.find(b => b.row === coord.r && b.col === coord.c);
      if (neighbor && !connectedToTop.has(neighbor.id)) {
        connectedToTop.add(neighbor.id);
        queue.push(neighbor);
      }
    }
  }
  return bubbles.filter(b => !connectedToTop.has(b.id));
}

export function getExplosionCluster(center: Bubble, bubbles: Bubble[], radius: number = 2.5): Bubble[] {
  const cluster: Bubble[] = [];
  const radiusSq = (radius * BUBBLE_DIAMETER) ** 2;
  for (const b of bubbles) {
    if (b.isPopping || b.isFalling) continue;
    const dx = b.x - center.x;
    const dy = b.y - center.y;
    if (dx * dx + dy * dy < radiusSq) cluster.push(b);
  }
  return cluster;
}

export function getRandomColor(): BubbleType {
  return BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
}
