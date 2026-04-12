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
  isProcessing: boolean;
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
  red: '#FF1A1A',
  blue: '#1A75FF',
  green: '#2BFF2B',
  yellow: '#FFFF00',
  purple: '#BF00FF',
  cyan: '#00FFFF',
};

export const BUBBLE_SYMBOL_MAP: Record<BubbleColor, string> = {
  red: '★',
  blue: '◆',
  green: '▲',
  yellow: '●',
  purple: '■',
  cyan: '✚',
};
