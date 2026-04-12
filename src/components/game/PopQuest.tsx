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
  getRandomColor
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
  Coins
} from 'lucide-react';
import { generateChallengeLevel } from '@/ai/flows/ai-generated-challenge-levels-flow';
import * as Tone from 'tone';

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
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const audioInitialized = useRef(false);

  // Initialize sounds
  const playSound = (type: 'pop' | 'shoot' | 'win' | 'fail') => {
    if (!audioInitialized.current) return;
    const synth = new Tone.PolySynth().toDestination();
    if (type === 'pop') synth.triggerAttackRelease("C4", "8n");
    if (type === 'shoot') synth.triggerAttackRelease("G2", "16n");
    if (type === 'win') synth.triggerAttackRelease(["C4", "E4", "G4"], "4n");
    if (type === 'fail') synth.triggerAttackRelease(["G2", "Eb2"], "4n");
  };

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
  }, []);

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

    const newProjectile = {
      id: Math.random().toString(),
      type: gameState.nextBubble,
      x: (containerRef.current?.clientWidth || 400) / 2,
      y: (containerRef.current?.clientHeight || 600) - 60,
      vx,
      vy
    };

    setGameState(prev => ({
      ...prev,
      projectiles: [newProjectile],
      nextBubble: getRandomColor()
    }));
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

      // Check collision with other bubbles or top wall
      let collision = false;
      let targetRow = -1;
      let targetCol = -1;

      if (p.y - BUBBLE_RADIUS <= 0) {
        collision = true;
        // Find best slot on top row
        targetRow = 0;
        targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((p.x - BUBBLE_RADIUS) / BUBBLE_DIAMETER)));
      } else {
        for (const b of prev.bubbles) {
          const dist = Math.hypot(p.x - b.x, p.y - b.y);
          if (dist < BUBBLE_DIAMETER * 0.9) {
            collision = true;
            // Snapping logic
            targetRow = Math.round(p.y / ROW_HEIGHT);
            const isEven = targetRow % 2 === 0;
            const offsetX = isEven ? BUBBLE_RADIUS : BUBBLE_DIAMETER;
            targetCol = Math.round((p.x - offsetX) / BUBBLE_DIAMETER);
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

        const newBubbles = [...prev.bubbles, newBubble];
        
        // Match 3 logic
        const cluster = findMatchingCluster(newBubble, newBubbles);
        let scoreAdd = 0;
        let finalBubbles = newBubbles;

        if (cluster.length >= 3) {
          playSound('pop');
          scoreAdd = cluster.length * 10;
          finalBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
          
          // Floating bubbles fall
          const floaters = findFloatingBubbles(finalBubbles);
          if (floaters.length > 0) {
            scoreAdd += floaters.length * 20;
            finalBubbles = finalBubbles.filter(b => !floaters.some(f => f.id === b.id));
          }
        }

        const isComplete = finalBubbles.length === 0;
        if (isComplete) playSound('win');

        return {
          ...prev,
          bubbles: finalBubbles,
          projectiles: [],
          score: prev.score + scoreAdd,
          isLevelComplete: isComplete,
          isGameOver: targetRow > GRID_HEIGHT - 2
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

    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }

    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const shooterX = rect.width / 2;
    const shooterY = rect.height - 60;

    const angle = Math.atan2(mouseY - shooterY, mouseX - shooterX);
    shootProjectile(angle);
  };

  const toggleColorblind = () => {
    setGameState(prev => ({ ...prev, colorblindMode: !prev.colorblindMode }));
  };

  return (
    <div className="game-container shadow-2xl overflow-hidden touch-none select-none relative">
      {/* HUD - TOP */}
      <div className="absolute top-0 left-0 right-0 p-4 z-10 flex justify-between items-center bg-background/80 backdrop-blur-sm border-b border-white/10">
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
          <Button variant="ghost" size="icon" onClick={toggleColorblind} className="rounded-full hover:bg-white/10">
            {gameState.colorblindMode ? <EyeOff className="w-5 h-5 text-primary" /> : <Eye className="w-5 h-5 text-muted-foreground" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setGameState(p => ({...p, isPaused: true}))} className="rounded-full hover:bg-white/10">
            <Settings className="w-5 h-5 text-white" />
          </Button>
        </div>
      </div>

      {/* GAME BOARD */}
      <div 
        ref={containerRef}
        className="relative w-full h-full pt-20 overflow-hidden cursor-crosshair bg-background"
        onMouseDown={handleInteraction}
      >
        <svg className="w-full h-full pointer-events-none">
          {/* Static Bubbles */}
          {gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`}>
              <circle
                r={BUBBLE_RADIUS - 2}
                fill={BUBBLE_COLOR_MAP[bubble.type as BubbleColor] || '#555'}
                className="transition-all duration-300 bubble-shadow"
              />
              <circle
                r={BUBBLE_RADIUS - 8}
                cx={-4}
                cy={-4}
                fill="white"
                fillOpacity={0.1}
              />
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
                fill={BUBBLE_COLOR_MAP[p.type as BubbleColor] || '#555'}
                className="bubble-shadow"
              />
              {gameState.colorblindMode && p.type in BUBBLE_SYMBOL_MAP && (
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="white"
                  fontSize="14"
                  fontWeight="black"
                >
                  {BUBBLE_SYMBOL_MAP[p.type as BubbleColor]}
                </text>
              )}
            </g>
          ))}

          {/* Shooter Base */}
          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - 60 : 540})`}>
            <circle r="40" fill="hsl(var(--card))" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />
            <circle
              r={BUBBLE_RADIUS}
              fill={BUBBLE_COLOR_MAP[gameState.nextBubble as BubbleColor] || '#555'}
              className="bubble-shadow animate-float"
            />
            {gameState.colorblindMode && gameState.nextBubble in BUBBLE_SYMBOL_MAP && (
                <text
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="white"
                  fontSize="14"
                  fontWeight="black"
                >
                  {BUBBLE_SYMBOL_MAP[gameState.nextBubble as BubbleColor]}
                </text>
            )}
          </g>
        </svg>
      </div>

      {/* FOOTER - POWERUPS */}
      <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-around items-center bg-background/60 backdrop-blur-md border-t border-white/10">
        <Button variant="outline" className="flex flex-col gap-0 h-14 w-16 rounded-xl border-white/10 bg-white/5 hover:bg-white/10 hover:border-primary">
          <Zap className="w-5 h-5 text-orange-500" />
          <span className="text-[10px] font-bold uppercase text-white">{gameState.powerups.fireballCount}</span>
        </Button>
        <Button variant="outline" className="flex flex-col gap-0 h-14 w-16 rounded-xl border-white/10 bg-white/5 hover:bg-white/10 hover:border-primary">
          <Bomb className="w-5 h-5 text-red-500" />
          <span className="text-[10px] font-bold uppercase text-white">{gameState.powerups.bombCount}</span>
        </Button>
        <Button 
            disabled={isAiGenerating}
            onClick={handleAiLevel}
            variant="default" className="flex flex-col gap-0 h-14 px-4 rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20"
        >
          {isAiGenerating ? <RotateCcw className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5 text-white" />}
          <span className="text-[10px] font-bold uppercase text-white">AI Challenge</span>
        </Button>
      </div>

      {/* OVERLAYS */}
      {(gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <Card className="w-full max-sm p-8 text-center animate-in zoom-in-95 duration-300 border-white/10 bg-card">
            {gameState.isLevelComplete ? (
              <>
                <div className="w-20 h-20 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trophy className="w-10 h-10 text-yellow-500" />
                </div>
                <h2 className="text-3xl font-black mb-2 font-headline text-white">Level {gameState.level} Cleared!</h2>
                <p className="text-muted-foreground mb-6">Great shooting! Your score: {gameState.score}</p>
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
                <p className="text-muted-foreground mb-6">The bubbles reached the bottom! Try again?</p>
                <Button onClick={() => startNewGame(gameState.level)} className="w-full py-6 text-lg rounded-2xl bg-primary hover:bg-primary/90 font-bold">
                  Retry Level
                </Button>
              </>
            ) : (
              <>
                <div className="flex justify-center mb-6">
                   <div className="text-6xl font-black text-primary font-headline tracking-tighter">PopQuest</div>
                </div>
                <h2 className="text-xl font-bold mb-6 font-headline text-white">Ready to Pop?</h2>
                <div className="grid grid-cols-1 gap-4">
                  <Button onClick={() => setGameState(p => ({...p, isPaused: false}))} className="py-8 text-xl rounded-2xl bg-primary hover:bg-primary/90 shadow-xl shadow-primary/20 font-bold">
                    <Play className="w-6 h-6 mr-2 fill-current" />
                    {gameState.score > 0 ? 'Resume Game' : 'Start Playing'}
                  </Button>
                  <Button variant="outline" onClick={() => startNewGame(1)} className="py-6 rounded-2xl border-white/10 hover:bg-white/5 font-bold text-white">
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
