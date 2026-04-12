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

/**
 * Creates a procedurally generated grid for stage-based progression.
 * Scales difficulty from level 1 to 500.
 */
export function createInitialGrid(level: number): Bubble[] {
  const bubbles: Bubble[] = [];
  
  // Difficulty Scaling
  // Rows: Start at 5, max at 12
  const rowsToFill = Math.min(5 + Math.floor(level / 40), 12);
  
  // Colors: Start with 3 colors, max at 6 (full palette)
  const availableColorsCount = Math.min(3 + Math.floor(level / 80), 6);
  const currentColors = BUBBLE_COLORS.slice(0, availableColorsCount);
  
  // Rock Chance: Increases with level (0% at start, up to 15% at late levels)
  const rockChance = level < 10 ? 0 : Math.min(0.02 + (level / 1500), 0.15);

  for (let r = 0; r < rowsToFill; r++) {
    const colsInRow = (r % 2 === 0 ? GRID_WIDTH : GRID_WIDTH - 1);
    for (let c = 0; c < colsInRow; c++) {
      // Deterministic but random-feeling pattern based on level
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
  
  // Safety check: Ensure we don't start with an impossible level (too many rocks at bottom)
  // We filter rocks from the bottom-most active row to prevent early blocks
  return bubbles.map(b => (b.row === rowsToFill - 1 && b.type === 'rock') ? currentColors[0] : b);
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

  // Optimization: use a map for faster neighbor lookup if needed, 
  // but for 100-200 bubbles, simple find is okay.
  return potential.filter(p => bubbles.some(b => b.row === p.r && b.col === p.c));
}

export function findMatchingCluster(bubble: Bubble, bubbles: Bubble[]): Bubble[] {
  if (bubble.type === 'rock') return [];
  
  let matchType = bubble.type;
  if (matchType === 'rainbow') {
    const neighbors = findNeighbors(bubble.row, bubble.col, bubbles);
    const adjacentColors = neighbors
      .map(n => bubbles.find(b => b.row === n.row && b.col === n.col)?.type)
      .filter(t => t && BUBBLE_COLORS.includes(t as any));
    
    if (adjacentColors.length > 0) {
      matchType = adjacentColors[0] as BubbleType;
    } else {
      return [bubble];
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

export function getExplosionCluster(center: Bubble, bubbles: Bubble[], radius: number = 2.5): Bubble[] {
  const cluster: Bubble[] = [];
  const radiusSq = (radius * BUBBLE_DIAMETER) ** 2;
  
  for (const b of bubbles) {
    const dx = b.x - center.x;
    const dy = b.y - center.y;
    if (dx * dx + dy * dy < radiusSq) {
      cluster.push(b);
    }
  }
  return cluster;
}

export function getRandomColor(): BubbleType {
  return BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)];
}
