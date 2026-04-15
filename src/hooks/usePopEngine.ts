import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  GameState, 
  Bubble, 
  BubbleType, 
  BubbleColor,
  BUBBLE_COLORS
} from '../lib/types';
import { 
  createInitialGrid, 
  getBubblePosition, 
  GRID_WIDTH, 
  GRID_HEIGHT, 
  BUBBLE_RADIUS, 
  BUBBLE_DIAMETER,
  ROW_HEIGHT,
  findMatchingCluster,
  findFloatingBubbles,
  getExplosionCluster,
  getRandomColor
} from '../lib/game-engine';
import { saveScore } from '../lib/leaderboard';
import { playSound as playGlobalSound } from '../lib/sound-manager';
import * as Tone from 'tone';

const SHOOTER_Y_OFFSET = 260;

export function usePopEngine() {
  const [gameState, setGameState] = useState<GameState>({
    level: 1,
    score: 0,
    highScore: 0,
    bubbles: createInitialGrid(1),
    currentBubble: getRandomColor(),
    nextBubble: getRandomColor(),
    projectiles: [],
    isGameOver: false,
    isPaused: true,
    isLevelComplete: false,
    isProcessing: false,
    consecutivePops: 0,
    coins: 500,
    colorblindMode: false,
    powerups: { fireballCount: 3, bombCount: 2, rainbowCount: 1 },
    theme: 'cyber'
  });

  const [aimAngle, setAimAngle] = useState<number | null>(null);
  const [activePowerup, setActivePowerup] = useState<'fireball' | 'bomb' | 'rainbow' | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [comboText, setComboText] = useState<{text: string, x: number, y: number} | null>(null);
  const [scorePopups, setScorePopups] = useState<{id: string, text: string, x: number, y: number}[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [zenMode, setZenMode] = useState(false);

  const requestRef = useRef<number>(null);
  const audioInitialized = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem('popQuestHighScore');
    if (saved) {
      setGameState(prev => ({ ...prev, highScore: parseInt(saved) }));
    }
  }, []);

  const playSound = useCallback((type: 'pop' | 'shoot' | 'win' | 'fail' | 'powerup' | 'explode' | 'combo') => {
    playGlobalSound(type, soundEnabled);
  }, [soundEnabled]);

  const triggerShake = useCallback(() => {
    setIsShaking(true);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(50);
    }
    setTimeout(() => setIsShaking(false), 200);
  }, []);

  const startNewGame = useCallback((level: number = 1) => {
    setGameState(prev => ({
      ...prev,
      level,
      score: level === 1 ? 0 : prev.score,
      bubbles: createInitialGrid(level),
      currentBubble: getRandomColor(),
      nextBubble: getRandomColor(),
      projectiles: [],
      isGameOver: false,
      isPaused: false,
      isLevelComplete: false,
      isProcessing: false,
      consecutivePops: 0
    }));
  }, []);

  const update = useCallback(() => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) return;

    setGameState(prev => {
      if (prev.projectiles.length === 0) return prev;

      const p = prev.projectiles[0];
      const newX = p.x + p.vx;
      const newY = p.y + p.vy;
      const width = 400; // Hardcoded for now, will refactor to use container size

      let vx = p.vx;
      let x = newX;
      
      if (x - BUBBLE_RADIUS <= 0) {
        x = BUBBLE_RADIUS;
        vx *= -1;
      } else if (x + BUBBLE_RADIUS >= width) {
        x = width - BUBBLE_RADIUS;
        vx *= -1;
      }

      if (newY < -BUBBLE_RADIUS) return { ...prev, projectiles: [] };

      let collision = false;
      const activeBubbles = prev.bubbles.filter(b => !b.isPopping && !b.isFalling);
      
      for (const b of activeBubbles) {
          const dx = x - b.x;
          const dy = newY - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < BUBBLE_DIAMETER * BUBBLE_DIAMETER * 0.95) {
              collision = true;
              break;
          }
      }

      if (newY - BUBBLE_RADIUS <= 0) collision = true;

      if (collision) {
        const targetRow = Math.max(0, Math.round((newY - BUBBLE_RADIUS) / ROW_HEIGHT));
        const isEven = targetRow % 2 === 0;
        const offsetX = isEven ? BUBBLE_RADIUS : BUBBLE_DIAMETER;
        const targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((x - offsetX) / BUBBLE_DIAMETER)));

        const { x: snapX, y: snapY } = getBubblePosition(targetRow, targetCol);
        const newBubble: Bubble = {
          id: `b-${targetRow}-${targetCol}-${Date.now()}`,
          type: p.type,
          row: targetRow,
          col: targetCol,
          x: snapX,
          y: snapY
        };

        const tempBubbles = [...prev.bubbles, newBubble];
        let cluster: Bubble[] = [];
        let floaters: Bubble[] = [];
        let scoreAdd = 0;

        if (p.type === 'bomb' || p.type === 'fireball') {
          playSound('explode');
          triggerShake();
          if (typeof navigator !== 'undefined' && navigator.vibrate) {
            navigator.vibrate([100, 50, 100]);
          }
          cluster = getExplosionCluster(newBubble, tempBubbles, p.type === 'fireball' ? 4.5 : 2.8);
          scoreAdd = cluster.length * (p.type === 'fireball' ? 40 : 30);
        } else {
          cluster = findMatchingCluster(newBubble, tempBubbles);
          if (cluster.length >= 3) {
            playSound('pop');
            if (typeof navigator !== 'undefined' && navigator.vibrate) {
              navigator.vibrate(20);
            }
            
            // Base score for matches
            scoreAdd = cluster.length * 15;
            
            // Floating bubble bonus
            const remainingAfterPop = tempBubbles.filter(b => !cluster.some(c => c.id === b.id));
            floaters = findFloatingBubbles(remainingAfterPop);
            scoreAdd += floaters.length * 50;
            
            // Combo Multiplier
            const comboCount = prev.consecutivePops + 1;
            if (comboCount > 1) {
              playSound('combo');
              const multiplier = 1 + (comboCount * 0.5);
              scoreAdd = Math.round(scoreAdd * multiplier);
              
              const comboId = `s-${Date.now()}`;
              setScorePopups(s => [...s, { 
                id: comboId, 
                text: `COMBO x${comboCount}`, 
                x: newBubble.x, 
                y: newBubble.y - 40 
              }]);
              setTimeout(() => setScorePopups(s => s.filter(i => i.id !== comboId)), 1500);
            }
          }
        }

        const multiplier = Math.min(10, 1 + Math.floor(prev.consecutivePops / 2));
        scoreAdd *= multiplier;

        if (scoreAdd > 0) {
            const popupId = `s-${Date.now()}`;
            setScorePopups(s => [...s, { id: popupId, text: `+${scoreAdd}`, x: newBubble.x, y: newBubble.y }]);
            setTimeout(() => setScorePopups(s => s.filter(i => i.id !== popupId)), 1000);
        }

        const isGameOver = !zenMode && targetRow >= GRID_HEIGHT - 1;
        const updatedBubbles = prev.bubbles.map(b => {
            if (cluster.some(c => c.id === b.id)) return { ...b, isPopping: true };
            if (floaters.some(f => f.id === b.id)) return { ...b, isFalling: true };
            return b;
        });

        if (cluster.length >= 3 || p.type === 'bomb' || p.type === 'fireball') {
            const finalNewBubble = { ...newBubble, isPopping: true };
            setTimeout(() => {
                setGameState(gs => ({
                    ...gs,
                    bubbles: gs.bubbles.filter(b => !b.isPopping && !b.isFalling),
                    isProcessing: false,
                    isLevelComplete: gs.bubbles.filter(b => b.type !== 'rock' && !b.isPopping).length === 0
                }));
                
                // Save to leaderboard if level complete
                if (tempBubbles.filter(b => b.type !== 'rock' && !cluster.some(c => c.id === b.id)).length === 0) {
                    saveScore({
                        name: localStorage.getItem('popQuest_playerName') || 'Player',
                        score: prev.score + scoreAdd,
                        level: prev.level
                    });
                }
            }, 600);

            return {
                ...prev,
                bubbles: [...updatedBubbles, finalNewBubble],
                projectiles: [],
                score: prev.score + scoreAdd,
                isProcessing: true,
                consecutivePops: prev.consecutivePops + 1,
                coins: prev.coins + Math.floor(scoreAdd / 50)
            };
        }

        return {
          ...prev,
          bubbles: [...prev.bubbles, newBubble],
          projectiles: [],
          isGameOver,
          consecutivePops: 0
        };
      }

      return { 
        ...prev, 
        projectiles: [{ ...p, x, y: newY, vx }] 
      };
    });

    requestRef.current = requestAnimationFrame(update);
  }, [gameState.isPaused, gameState.isGameOver, gameState.isLevelComplete, gameState.isProcessing, playSound, triggerShake, zenMode]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [update]);

  const shootProjectile = (angle: number) => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete || gameState.isProcessing) return;
    if (gameState.projectiles.length > 0) return;

    if (!audioInitialized.current) {
        Tone.start();
        audioInitialized.current = true;
    }
    playSound('shoot');

    const speed = 18; 
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    const projectileType = activePowerup || gameState.currentBubble;

    setGameState(prev => ({
      ...prev,
      projectiles: [{
        id: `p-${Date.now()}`,
        type: projectileType,
        x: 200, // Hardcoded for now
        y: 600 - SHOOTER_Y_OFFSET, // Hardcoded for now
        vx,
        vy
      }],
      currentBubble: prev.nextBubble,
      nextBubble: getRandomColor(),
      powerups: {
        ...prev.powerups,
        fireballCount: activePowerup === 'fireball' ? prev.powerups.fireballCount - 1 : prev.powerups.fireballCount,
        bombCount: activePowerup === 'bomb' ? prev.powerups.bombCount - 1 : prev.powerups.bombCount,
        rainbowCount: activePowerup === 'rainbow' ? prev.powerups.rainbowCount - 1 : prev.powerups.rainbowCount,
      }
    }));
    setActivePowerup(null);
  };

  const usePowerup = (type: 'fireball' | 'bomb' | 'rainbow') => {
    const countKey = `${type}Count` as keyof typeof gameState.powerups;
    if (gameState.powerups[countKey] > 0) {
        setActivePowerup(activePowerup === type ? null : type);
        playSound('powerup');
    }
  };

  const buyPowerup = (type: 'fireball' | 'bomb' | 'rainbow', price: number) => {
      if (gameState.coins >= price) {
          setGameState(prev => ({
              ...prev,
              coins: prev.coins - price,
              powerups: {
                  ...prev.powerups,
                  [`${type}Count`]: prev.powerups[`${type}Count` as keyof typeof prev.powerups] + 1
              }
          }));
          playSound('powerup');
          return true;
      }
      return false;
  };

  return {
    gameState,
    setGameState,
    aimAngle,
    setAimAngle,
    activePowerup,
    setActivePowerup,
    isShaking,
    scorePopups,
    soundEnabled,
    setSoundEnabled,
    zenMode,
    setZenMode,
    startNewGame,
    shootProjectile,
    usePowerup,
    buyPowerup,
    audioInitialized
  };
}
