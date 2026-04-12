export type BubbleColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'cyan';

export type BubbleType = BubbleColor | 'fireball' | 'bomb' | 'rock' | 'rainbow' | 'empty';

export interface Bubble {
  id: string;
  type: BubbleType;
  row: number;
  col: number;
  x: number;
  y: number;
  isPopping?: boolean;
  isFalling?: boolean;
}

export interface Projectile {
  id: string;
  type: BubbleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface GameState {
  level: number;
  score: number;
  highScore: number;
  bubbles: Bubble[];
  nextBubble: BubbleType;
  projectiles: Projectile[];
  isGameOver: boolean;
  isPaused: boolean;
  isLevelComplete: boolean;
  isProcessing: boolean; // New: prevents shooting while animations are playing
  consecutivePops: number;
  coins: number;
  colorblindMode: boolean;
  powerups: {
    fireballCount: number;
    bombCount: number;
    rainbowCount: number;
  };
}

export const BUBBLE_COLORS: BubbleColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'cyan'];

export const BUBBLE_COLOR_MAP: Record<BubbleColor, string> = {
  red: '#FF5252',
  blue: '#448AFF',
  green: '#4CAF50',
  yellow: '#FFD740',
  purple: '#E040FB',
  cyan: '#00BCD4',
};

export const BUBBLE_SYMBOL_MAP: Record<BubbleColor, string> = {
  red: '★',
  blue: '◆',
  green: '▲',
  yellow: '●',
  purple: '■',
  cyan: '✚',
};
