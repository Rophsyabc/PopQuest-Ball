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
  currentBubble: BubbleType;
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
  theme: 'cyber' | 'glass' | 'retro'; // New themes
}

export const BUBBLE_COLORS: BubbleColor[] = ['red', 'blue', 'green', 'yellow', 'purple', 'cyan'];

export const BUBBLE_COLOR_MAP: Record<BubbleColor, string> = {
  red: '#FF1E56', // Neon Pink
  blue: '#00D2FF', // Electric Blue
  green: '#54E346', // Acid Green
  yellow: '#F9D923', // Bright Yellow
  purple: '#A655F7', // Cyber Purple
  cyan: '#00FAFF', // Cyber Cyan
};

export const NEON_EMISSIVE_MAP: Record<BubbleColor, string> = {
  red: '#440011',
  blue: '#001144',
  green: '#114400',
  yellow: '#444400',
  purple: '#220044',
  cyan: '#004444',
};

export const BUBBLE_SYMBOL_MAP: Record<BubbleColor, string> = {
  red: '★',
  blue: '◆',
  green: '▲',
  yellow: '●',
  purple: '■',
  cyan: '✚',
};
