"use client"

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  GameState, 
  Bubble as BubbleData, 
  BUBBLE_COLOR_MAP, 
  BUBBLE_SYMBOL_MAP, 
  BubbleType, 
  BUBBLE_COLORS,
  BubbleColor
} from '@/lib/types';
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
  getRandomColor,
  getExplosionCluster
} from '@/lib/game-engine';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  Trophy, 
  Settings, 
  Play, 
  RotateCcw, 
  Eye, 
  EyeOff, 
  Zap, 
  Bomb, 
  Home,
  Info,
  Coins,
  ArrowUp
} from 'lucide-react';
import { generateChallengeLevel } from '@/ai/flows/ai-generated-challenge-levels-flow';
import * as Tone from 'tone';
import { toast } from '@/hooks/use-toast';

export default function PopQuest() {
  const [gameState, setGameState] = useState<GameState>({
    level: 1,
    score: 0,
    bubbles: [],
    nextBubble: getRandomColor(),
    projectiles: [],
    isGameOver: false,
    isPaused: true,
    isLevelComplete: false,
    consecutivePops: 0,
    coins: 100,
    colorblindMode: false,
    powerups: { fireballCount: 3, bombCount: 2 }
  });

  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aimAngle, setAimAngle] = useState<number | null>(null);
  const [activePowerup, setActivePowerup] = useState<'fireball' | 'bomb' | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const audioInitialized = useRef(false);

  const playSound = (type: 'pop' | 'shoot' | 'win' | 'fail' | 'powerup') => {
    if (!audioInitialized.current) return;
    const synth = new Tone.PolySynth().toDestination();
    if (type === 'pop') synth.triggerAttackRelease("C4", "8n");
    if (type === 'shoot') synth.triggerAttackRelease("G2", "16n");
    if (type === 'win') synth.triggerAttackRelease(["C4", "E4", "G4"], "4n");
    if (type === 'fail') synth.triggerAttackRelease(["G2", "Eb2"], "4n");
    if (type === 'powerup') synth.triggerAttackRelease("E5", "8n");
  };

  const checkDailyReward = useCallback(() => {
    const lastReward = localStorage.getItem('lastPopQuestReward');
    const today = new Date().toDateString();
    
    if (lastReward !== today) {
      const bonus = 50;
      setGameState(prev => ({ ...prev, coins: prev.coins + bonus }));
      localStorage.setItem('lastPopQuestReward', today);
      toast({
        title: "Daily Reward!",
        description: `You received ${bonus} coins for logging in today!`,
      });
    }
  }, []);

  const startNewGame = useCallback((level: number = 1) => {
    setGameState(prev => ({
      ...prev,
      level,
      score: level === 1 ? 0 : prev.score,
      bubbles: createInitialGrid(level),
      nextBubble: getRandomColor(),
      projectiles: [],
      isGameOver: false,
      isPaused: false,
      isLevelComplete: false,
      consecutivePops: 0
    }));
    checkDailyReward();
  }, [checkDailyReward]);

  const handleAiLevel = async () => {
    setIsAiGenerating(true);
    try {
      const aiLevel = await generateChallengeLevel({
        levelNumber: gameState.level,
        difficulty: gameState.level > 10 ? 'hard' : 'medium',
        availableBubbleColors: BUBBLE_COLORS,
        gridWidth: GRID_WIDTH,
        gridHeight: GRID_HEIGHT,
        specialBubbleTypesAllowed: true,
        maxSpecialBubbles: 3
      });
      
      const newBubbles: BubbleData[] = [];
      aiLevel.bubbleGrid.forEach((row, r) => {
        row.forEach((type, c) => {
          if (type !== 'empty') {
            const { x, y } = getBubblePosition(r, c);
            newBubbles.push({
              id: `ai-${r}-${c}`,
              type: type as BubbleType,
              row: r,
              col: c,
              x,
              y
            });
          }
        });
      });

      setGameState(prev => ({
        ...prev,
        bubbles: newBubbles,
        isPaused: false,
        isGameOver: false,
        isLevelComplete: false
      }));
    } finally {
      setIsAiGenerating(false);
    }
  };

  const shootProjectile = (angle: number) => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) return;
    if (gameState.projectiles.length > 0) return;

    if (!audioInitialized.current) {
        Tone.start();
        audioInitialized.current = true;
    }
    playSound('shoot');

    const speed = 12;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;

    const projectileType = activePowerup || gameState.nextBubble;

    const newProjectile = {
      id: Math.random().toString(),
      type: projectileType,
      x: (containerRef.current?.clientWidth || 400) / 2,
      y: (containerRef.current?.clientHeight || 600) - 60,
      vx,
      vy
    };

    setGameState(prev => ({
      ...prev,
      projectiles: [newProjectile],
      nextBubble: getRandomColor(),
      powerups: {
        ...prev.powerups,
        fireballCount: activePowerup === 'fireball' ? prev.powerups.fireballCount - 1 : prev.powerups.fireballCount,
        bombCount: activePowerup === 'bomb' ? prev.powerups.bombCount - 1 : prev.powerups.bombCount,
      }
    }));
    setActivePowerup(null);
  };

  const update = useCallback(() => {
    if (gameState.isPaused || gameState.isGameOver) return;

    setGameState(prev => {
      if (prev.projectiles.length === 0) return prev;

      const updatedProjectiles = prev.projectiles.map(p => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy
      }));

      const p = updatedProjectiles[0];
      const width = containerRef.current?.clientWidth || 400;

      // Wall bounce
      if (p.x - BUBBLE_RADIUS <= 0 || p.x + BUBBLE_RADIUS >= width) {
        p.vx *= -1;
      }

      // Collision detection
      let collision = false;
      let targetRow = -1;
      let targetCol = -1;

      if (p.y - BUBBLE_RADIUS <= 0) {
        collision = true;
        targetRow = 0;
        targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((p.x - BUBBLE_RADIUS) / BUBBLE_DIAMETER)));
      } else {
        for (const b of prev.bubbles) {
          const dist = Math.hypot(p.x - b.x, p.y - b.y);
          if (dist < BUBBLE_DIAMETER * 0.9) {
            collision = true;
            targetRow = Math.round(p.y / ROW_HEIGHT);
            const isEven = targetRow % 2 === 0;
            const offsetX = isEven ? BUBBLE_RADIUS : BUBBLE_DIAMETER;
            targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((p.x - offsetX) / BUBBLE_DIAMETER)));
            break;
          }
        }
      }

      if (collision) {
        const { x, y } = getBubblePosition(targetRow, targetCol);
        const newBubble: BubbleData = {
          id: `b-${targetRow}-${targetCol}-${Date.now()}`,
          type: p.type,
          row: targetRow,
          col: targetCol,
          x,
          y
        };

        let newBubbles = [...prev.bubbles, newBubble];
        let scoreAdd = 0;
        let popsCount = 0;
        let droppedCount = 0;

        if (p.type === 'bomb') {
          playSound('pop');
          const cluster = getExplosionCluster(newBubble, newBubbles, 3);
          popsCount = cluster.length;
          scoreAdd = popsCount * 15;
          newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
        } else if (p.type === 'fireball') {
          playSound('pop');
          const cluster = getExplosionCluster(newBubble, newBubbles, 5); // Larger range
          popsCount = cluster.length;
          scoreAdd = popsCount * 15;
          newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
        } else {
          const cluster = findMatchingCluster(newBubble, newBubbles);
          if (cluster.length >= 3) {
            playSound('pop');
            popsCount = cluster.length;
            scoreAdd = popsCount * 10;
            newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
            
            const floaters = findFloatingBubbles(newBubbles);
            if (floaters.length > 0) {
              droppedCount = floaters.length;
              scoreAdd += droppedCount * 20;
              newBubbles = newBubbles.filter(b => !floaters.some(f => f.id === b.id));
            }
          }
        }

        // Streak & Reward logic
        const newConsecutive = popsCount > 0 ? prev.consecutivePops + 1 : 0;
        let newFireballs = prev.powerups.fireballCount;
        let newBombs = prev.powerups.bombCount;

        if (newConsecutive >= 7) {
          newFireballs += 1;
          playSound('powerup');
          toast({ title: "Power-up Earned!", description: "7 pops in a row! You got a Fireball." });
        }
        if (droppedCount >= 10) {
          newBombs += 1;
          playSound('powerup');
          toast({ title: "Power-up Earned!", description: "Dropped 10+ bubbles! You got a Bomb." });
        }

        const isComplete = newBubbles.filter(b => b.type !== 'rock').length === 0;
        if (isComplete) playSound('win');

        return {
          ...prev,
          bubbles: newBubbles,
          projectiles: [],
          score: prev.score + scoreAdd,
          isLevelComplete: isComplete,
          isGameOver: targetRow > GRID_HEIGHT - 2,
          consecutivePops: newConsecutive,
          powerups: { fireballCount: newFireballs, bombCount: newBombs }
        };
      }

      return { ...prev, projectiles: updatedProjectiles };
    });

    requestRef.current = requestAnimationFrame(update);
  }, [gameState.isPaused, gameState.isGameOver]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [update]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const handleInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameState.isPaused) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const shooterX = rect.width / 2;
    const shooterY = rect.height - 60;

    const angle = Math.atan2(mouseY - shooterY, mouseX - shooterX);
    
    if (e.type === 'mousedown' || e.type === 'touchstart') {
        shootProjectile(angle);
    } else if (e.type === 'mousemove' || e.type === 'touchmove') {
        setAimAngle(angle);
    }
  };

  const toggleColorblind = () => {
    setGameState(prev => ({ ...prev, colorblindMode: !prev.colorblindMode }));
  };

  const usePowerup = (type: 'fireball' | 'bomb') => {
    if (type === 'fireball' && gameState.powerups.fireballCount > 0) {
        setActivePowerup(activePowerup === 'fireball' ? null : 'fireball');
    } else if (type === 'bomb' && gameState.powerups.bombCount > 0) {
        setActivePowerup(activePowerup === 'bomb' ? null : 'bomb');
    }
  };

  return (
    <div className="game-container shadow-2xl overflow-hidden touch-none select-none relative bg-black">
      {/* HUD - TOP */}
      <div className="absolute top-0 left-0 right-0 p-4 z-10 flex justify-between items-center bg-black/40 backdrop-blur-md border-b border-white/5">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Level</span>
          <span className="text-2xl font-black text-primary font-headline">{gameState.level}</span>
        </div>
        
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Score</span>
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-yellow-500" />
            <span className="text-2xl font-black font-headline text-white">{gameState.score}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="ghost" size="icon" onClick={toggleColorblind} className="rounded-full hover:bg-white/5">
            {gameState.colorblindMode ? <EyeOff className="w-5 h-5 text-primary" /> : <Eye className="w-5 h-5 text-muted-foreground" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setGameState(p => ({...p, isPaused: true}))} className="rounded-full hover:bg-white/5">
            <Settings className="w-5 h-5 text-white" />
          </Button>
        </div>
      </div>

      {/* GAME BOARD */}
      <div 
        ref={containerRef}
        className="relative w-full h-full pt-20 overflow-hidden cursor-crosshair"
        onMouseDown={handleInteraction}
        onMouseMove={handleInteraction}
        onTouchStart={handleInteraction}
        onTouchMove={handleInteraction}
      >
        <svg className="w-full h-full pointer-events-none">
          {/* Aim Line */}
          {aimAngle !== null && !gameState.isPaused && !gameState.isGameOver && (
             <line 
                x1={containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}
                y1={containerRef.current?.clientHeight ? containerRef.current.clientHeight - 60 : 540}
                x2={(containerRef.current?.clientWidth || 400) / 2 + Math.cos(aimAngle) * 500}
                y2={(containerRef.current?.clientHeight || 600) - 60 + Math.sin(aimAngle) * 500}
                stroke="white"
                strokeWidth="1"
                strokeDasharray="4 4"
                className="opacity-20"
             />
          )}

          {/* Static Bubbles */}
          {gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`}>
              <circle
                r={BUBBLE_RADIUS - 2}
                fill={bubble.type === 'rock' ? '#444' : (BUBBLE_COLOR_MAP[bubble.type as BubbleColor] || '#555')}
                className="transition-all duration-300 bubble-shadow"
                stroke={bubble.type === 'rock' ? '#666' : 'none'}
                strokeWidth={bubble.type === 'rock' ? 2 : 0}
              />
              <circle
                r={BUBBLE_RADIUS - 8}
                cx={-4}
                cy={-4}
                fill="white"
                fillOpacity={0.1}
              />
              {bubble.type === 'rock' && (
                  <path d="M-8,-8 L8,8 M-8,8 L8,-8" stroke="#333" strokeWidth="2" />
              )}
              {gameState.colorblindMode && bubble.type in BUBBLE_SYMBOL_MAP && (
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="white"
                  fontSize="14"
                  fontWeight="black"
                >
                  {BUBBLE_SYMBOL_MAP[bubble.type as BubbleColor]}
                </text>
              )}
            </g>
          ))}

          {/* Projectiles */}
          {gameState.projectiles.map(p => (
            <g key={p.id} transform={`translate(${p.x},${p.y})`}>
              <circle
                r={BUBBLE_RADIUS - 2}
                fill={p.type === 'fireball' ? '#FF8E4D' : p.type === 'bomb' ? '#EC0A1E' : (BUBBLE_COLOR_MAP[p.type as BubbleColor] || '#555')}
                className="bubble-shadow"
              />
              {(p.type === 'fireball' || p.type === 'bomb') && (
                  <circle r={BUBBLE_RADIUS} fill="none" stroke="white" strokeWidth="2" className="animate-pulse" />
              )}
            </g>
          ))}

          {/* Shooter Base */}
          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - 60 : 540})`}>
            <circle r="40" fill="#111" stroke="rgba(255,255,255,0.05)" strokeWidth="2" />
            <circle
              r={BUBBLE_RADIUS}
              fill={activePowerup === 'fireball' ? '#FF8E4D' : activePowerup === 'bomb' ? '#EC0A1E' : (BUBBLE_COLOR_MAP[gameState.nextBubble as BubbleColor] || '#555')}
              className="bubble-shadow animate-float"
            />
          </g>
        </svg>
      </div>

      {/* FOOTER - POWERUPS */}
      <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-around items-center bg-black/40 backdrop-blur-md border-t border-white/5">
        <Button 
            variant="outline" 
            onClick={() => usePowerup('fireball')}
            className={`flex flex-col gap-0 h-14 w-16 rounded-xl border-white/5 bg-white/5 hover:bg-white/10 ${activePowerup === 'fireball' ? 'border-primary bg-primary/20' : ''}`}
        >
          <Zap className={`w-5 h-5 ${gameState.powerups.fireballCount > 0 ? 'text-orange-500' : 'text-muted-foreground'}`} />
          <span className="text-[10px] font-bold uppercase text-white">{gameState.powerups.fireballCount}</span>
        </Button>
        <Button 
            variant="outline" 
            onClick={() => usePowerup('bomb')}
            className={`flex flex-col gap-0 h-14 w-16 rounded-xl border-white/5 bg-white/5 hover:bg-white/10 ${activePowerup === 'bomb' ? 'border-accent bg-accent/20' : ''}`}
        >
          <Bomb className={`w-5 h-5 ${gameState.powerups.bombCount > 0 ? 'text-red-500' : 'text-muted-foreground'}`} />
          <span className="text-[10px] font-bold uppercase text-white">{gameState.powerups.bombCount}</span>
        </Button>
        <Button 
            disabled={isAiGenerating}
            onClick={handleAiLevel}
            variant="default" className="flex flex-col gap-0 h-14 px-4 rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20"
        >
          {isAiGenerating ? <RotateCcw className="w-5 h-5 animate-spin" /> : <ArrowUp className="w-5 h-5 text-white" />}
          <span className="text-[10px] font-bold uppercase text-white">AI Level</span>
        </Button>
      </div>

      {/* OVERLAYS */}
      {(gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <Card className="w-full max-sm p-8 text-center animate-in zoom-in-95 duration-300 border-white/5 bg-neutral-900 shadow-2xl">
            {gameState.isLevelComplete ? (
              <>
                <div className="w-20 h-20 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trophy className="w-10 h-10 text-yellow-500" />
                </div>
                <h2 className="text-3xl font-black mb-2 font-headline text-white">Level {gameState.level} Cleared!</h2>
                <p className="text-muted-foreground mb-6 font-bold uppercase tracking-tight">Score: {gameState.score}</p>
                <div className="flex flex-col gap-3">
                  <Button onClick={() => startNewGame(gameState.level + 1)} className="w-full py-6 text-lg rounded-2xl bg-primary hover:bg-primary/90 font-bold">
                    Next Level
                  </Button>
                </div>
              </>
            ) : gameState.isGameOver ? (
              <>
                <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <RotateCcw className="w-10 h-10 text-red-500" />
                </div>
                <h2 className="text-3xl font-black mb-2 font-headline text-white">Game Over</h2>
                <p className="text-muted-foreground mb-6">The bubbles reached the bottom!</p>
                <Button onClick={() => startNewGame(gameState.level)} className="w-full py-6 text-lg rounded-2xl bg-primary hover:bg-primary/90 font-bold">
                  Retry Level
                </Button>
              </>
            ) : (
              <>
                <div className="flex justify-center mb-6">
                   <div className="text-6xl font-black text-primary font-headline tracking-tighter">PopQuest</div>
                </div>
                <h2 className="text-xl font-bold mb-6 font-headline text-white/80">Retro Arcade Fun</h2>
                <div className="grid grid-cols-1 gap-4">
                  <Button onClick={() => setGameState(p => ({...p, isPaused: false}))} className="py-8 text-xl rounded-2xl bg-primary hover:bg-primary/90 shadow-xl shadow-primary/20 font-bold">
                    <Play className="w-6 h-6 mr-2 fill-current" />
                    {gameState.score > 0 ? 'Resume Game' : 'Start Playing'}
                  </Button>
                  <Button variant="outline" onClick={() => startNewGame(1)} className="py-6 rounded-2xl border-white/5 bg-white/5 hover:bg-white/10 font-bold text-white">
                    <RotateCcw className="w-5 h-5 mr-2" />
                    Reset Progress
                  </Button>
                </div>
                
                <div className="mt-8 flex justify-between items-center px-4">
                    <div className="flex flex-col items-center">
                        <Coins className="w-6 h-6 text-yellow-500 mb-1" />
                        <span className="text-sm font-bold text-white">{gameState.coins}</span>
                    </div>
                    <div className="flex flex-col items-center cursor-pointer opacity-50 hover:opacity-100 transition-opacity">
                        <Home className="w-6 h-6 text-muted-foreground mb-1" />
                        <span className="text-[10px] uppercase font-bold text-muted-foreground">Menu</span>
                    </div>
                    <div className="flex flex-col items-center cursor-pointer opacity-50 hover:opacity-100 transition-opacity">
                        <Info className="w-6 h-6 text-muted-foreground mb-1" />
                        <span className="text-[10px] uppercase font-bold text-muted-foreground">About</span>
                    </div>
                </div>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
