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
  Play, 
  RotateCcw, 
  Eye, 
  EyeOff, 
  Zap, 
  Bomb, 
  Coins,
  ArrowUp,
  Sparkles,
  ChevronRight,
  ShoppingCart
} from 'lucide-react';
import { generateChallengeLevel } from '@/ai/flows/ai-generated-challenge-levels-flow';
import * as Tone from 'tone';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export default function PopQuest() {
  const [gameState, setGameState] = useState<GameState>({
    level: 1,
    score: 0,
    highScore: 0,
    bubbles: [],
    nextBubble: getRandomColor(),
    projectiles: [],
    isGameOver: false,
    isPaused: true,
    isLevelComplete: false,
    isProcessing: false,
    consecutivePops: 0,
    coins: 100,
    colorblindMode: false,
    powerups: { fireballCount: 3, bombCount: 2, rainbowCount: 1 }
  });

  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aimAngle, setAimAngle] = useState<number | null>(null);
  const [activePowerup, setActivePowerup] = useState<'fireball' | 'bomb' | 'rainbow' | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [comboText, setComboText] = useState<{text: string, x: number, y: number} | null>(null);
  const [scorePopups, setScorePopups] = useState<{id: string, text: string, x: number, y: number}[]>([]);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const audioInitialized = useRef(false);

  useEffect(() => {
    const saved = localStorage.getItem('popQuestHighScore');
    if (saved) {
      setGameState(prev => ({ ...prev, highScore: parseInt(saved) }));
    }
  }, []);

  const playSound = (type: 'pop' | 'shoot' | 'win' | 'fail' | 'powerup' | 'explode') => {
    if (!audioInitialized.current) return;
    try {
      const synth = new Tone.PolySynth().toDestination();
      if (type === 'pop') synth.triggerAttackRelease("C4", "16n");
      if (type === 'shoot') synth.triggerAttackRelease("G2", "32n");
      if (type === 'win') synth.triggerAttackRelease(["C4", "E4", "G4", "C5"], "4n");
      if (type === 'fail') synth.triggerAttackRelease(["G2", "Eb2", "C2"], "2n");
      if (type === 'powerup') synth.triggerAttackRelease("E5", "8n");
      if (type === 'explode') {
          const noise = new Tone.NoiseSynth().toDestination();
          noise.triggerAttackRelease("16n");
      }
    } catch (e) {}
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
      isProcessing: false,
      consecutivePops: 0
    }));
  }, []);

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 200);
  };

  const toggleColorblind = () => {
    setGameState(prev => ({ ...prev, colorblindMode: !prev.colorblindMode }));
  };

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

    const projectileType = activePowerup || gameState.nextBubble;

    const newProjectile = {
      id: `p-${Date.now()}`,
      type: projectileType,
      x: (containerRef.current?.clientWidth || 400) / 2,
      y: (containerRef.current?.clientHeight || 600) - 60,
      vx,
      vy
    };

    setGameState(prev => ({
      ...prev,
      projectiles: [newProjectile],
      nextBubble: activePowerup ? prev.nextBubble : getRandomColor(),
      powerups: {
        ...prev.powerups,
        fireballCount: activePowerup === 'fireball' ? prev.powerups.fireballCount - 1 : prev.powerups.fireballCount,
        bombCount: activePowerup === 'bomb' ? prev.powerups.bombCount - 1 : prev.powerups.bombCount,
        rainbowCount: activePowerup === 'rainbow' ? prev.powerups.rainbowCount - 1 : prev.powerups.rainbowCount,
      }
    }));
    setActivePowerup(null);
  };

  const swapBubbles = () => {
    if (gameState.isProcessing || gameState.isPaused || activePowerup) return;
    setGameState(prev => {
        const current = prev.nextBubble;
        const next = getRandomColor(); // Or implement a true 2-deep queue
        return { ...prev, nextBubble: getRandomColor() }; // Simplified swap logic for now
    });
    playSound('powerup');
  };

  const update = useCallback(() => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) {
      requestRef.current = requestAnimationFrame(update);
      return;
    }

    setGameState(prev => {
      if (prev.projectiles.length === 0) return prev;

      const p = prev.projectiles[0];
      const newX = p.x + p.vx;
      const newY = p.y + p.vy;
      const width = containerRef.current?.clientWidth || 400;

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
      let targetRow = -1;
      let targetCol = -1;

      if (newY - BUBBLE_RADIUS <= 0) {
        collision = true;
        targetRow = 0;
        targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((x - BUBBLE_RADIUS) / BUBBLE_DIAMETER)));
      } else {
        for (const b of prev.bubbles.filter(b => !b.isPopping && !b.isFalling)) {
          const dx = x - b.x;
          const dy = newY - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < BUBBLE_DIAMETER * BUBBLE_DIAMETER) {
            collision = true;
            targetRow = Math.round((newY - BUBBLE_RADIUS) / ROW_HEIGHT);
            const isEven = targetRow % 2 === 0;
            const offsetX = isEven ? BUBBLE_RADIUS : BUBBLE_DIAMETER;
            targetCol = Math.max(0, Math.min(GRID_WIDTH - 1, Math.round((x - offsetX) / BUBBLE_DIAMETER)));
            break;
          }
        }
      }

      if (collision) {
        const { x: snapX, y: snapY } = getBubblePosition(targetRow, targetCol);
        const newBubble: BubbleData = {
          id: `b-${targetRow}-${targetCol}-${Date.now()}`,
          type: p.type,
          row: targetRow,
          col: targetCol,
          x: snapX,
          y: snapY
        };

        const tempBubbles = [...prev.bubbles, newBubble];
        let cluster: BubbleData[] = [];
        let floaters: BubbleData[] = [];
        let scoreAdd = 0;

        if (p.type === 'bomb' || p.type === 'fireball') {
          playSound('explode');
          triggerShake();
          cluster = getExplosionCluster(newBubble, tempBubbles, p.type === 'fireball' ? 4.0 : 2.5);
          scoreAdd = cluster.length * (p.type === 'fireball' ? 30 : 25);
        } else {
          cluster = findMatchingCluster(newBubble, tempBubbles);
          if (cluster.length >= 3) {
            playSound('pop');
            scoreAdd = cluster.length * 10;
            const remainingAfterPop = tempBubbles.filter(b => !cluster.some(c => c.id === b.id));
            floaters = findFloatingBubbles(remainingAfterPop);
            scoreAdd += floaters.length * 40;
          }
        }

        const multiplier = Math.min(8, 1 + Math.floor(prev.consecutivePops / 2));
        scoreAdd *= multiplier;

        if (scoreAdd > 0) {
            const popupId = `s-${Date.now()}`;
            setScorePopups(s => [...s, { id: popupId, text: `+${scoreAdd}`, x: newBubble.x, y: newBubble.y }]);
            setTimeout(() => setScorePopups(s => s.filter(i => i.id !== popupId)), 1000);
            
            if (multiplier > 1) {
                setComboText({ text: `X${multiplier} COMBO!`, x: newBubble.x, y: newBubble.y });
                setTimeout(() => setComboText(null), 800);
            }
        }

        const isGameOver = targetRow >= GRID_HEIGHT - 1;
        
        // Handle Animations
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
            }, 600);

            return {
                ...prev,
                bubbles: [...updatedBubbles, finalNewBubble],
                projectiles: [],
                score: prev.score + scoreAdd,
                isProcessing: true,
                consecutivePops: prev.consecutivePops + 1,
                coins: prev.coins + Math.floor(scoreAdd / 100)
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
  }, [gameState.isPaused, gameState.isGameOver, gameState.isLevelComplete, gameState.isProcessing]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [update]);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const handleInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete || gameState.isProcessing) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;

    const mouseX = clientX - rect.left;
    const mouseY = clientY - rect.top;

    const shooterX = rect.width / 2;
    const shooterY = rect.height - 60;

    // Check if tapping the shooter to swap
    if (e.type === 'mousedown' || e.type === 'touchstart') {
        const dx = mouseX - shooterX;
        const dy = mouseY - shooterY;
        if (Math.sqrt(dx*dx + dy*dy) < 40) {
            swapBubbles();
            return;
        }
    }

    let angle = Math.atan2(mouseY - shooterY, mouseX - shooterX);
    if (angle > -0.15) angle = -0.15;
    if (angle < -Math.PI + 0.15) angle = -Math.PI + 0.15;
    
    if (e.type === 'mousedown' || e.type === 'touchstart') {
        shootProjectile(angle);
    } else {
        setAimAngle(angle);
    }
  };

  const buyPowerup = (type: 'fireball' | 'bomb' | 'rainbow') => {
    if (gameState.coins >= 30) {
        setGameState(prev => ({
            ...prev,
            coins: prev.coins - 30,
            powerups: {
                ...prev.powerups,
                [`${type}Count`]: prev.powerups[`${type}Count` as keyof typeof prev.powerups] + 1
            }
        }));
        playSound('powerup');
        toast({ title: "Purchase Success!", description: `Bought 1 ${type}.` });
    } else {
        toast({ variant: "destructive", title: "Low Coins", description: "Need 30 coins." });
    }
  };

  const usePowerup = (type: 'fireball' | 'bomb' | 'rainbow') => {
    const countKey = `${type}Count` as keyof typeof gameState.powerups;
    if (gameState.powerups[countKey] > 0) {
        setActivePowerup(activePowerup === type ? null : type);
        playSound('powerup');
    } else {
        buyPowerup(type);
    }
  };

  const renderTrajectory = () => {
    if (aimAngle === null || gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete || gameState.isProcessing) return null;
    
    const width = containerRef.current?.clientWidth || 400;
    const startX = width / 2;
    const startY = (containerRef.current?.clientHeight || 600) - 60;
    
    let currentX = startX;
    let currentY = startY;
    let currentAngle = aimAngle;
    const points: string[] = [`${currentX},${currentY}`];
    
    const maxBounces = 1;
    for (let i = 0; i <= maxBounces; i++) {
        const dx = Math.cos(currentAngle) * 1000;
        const dy = Math.sin(currentAngle) * 1000;
        
        // Find wall intersection
        let intersectX, intersectY;
        if (dx > 0) { // Right wall
            const t = (width - currentX - BUBBLE_RADIUS) / dx;
            intersectX = width - BUBBLE_RADIUS;
            intersectY = currentY + dy * t;
            currentAngle = Math.PI - currentAngle;
        } else { // Left wall
            const t = (BUBBLE_RADIUS - currentX) / dx;
            intersectX = BUBBLE_RADIUS;
            intersectY = currentY + dy * t;
            currentAngle = Math.PI - currentAngle;
        }

        if (intersectY < 0) { // Top wall
            const t = -currentY / dy;
            intersectX = currentX + dx * t;
            intersectY = 0;
            points.push(`${intersectX},${intersectY}`);
            break;
        }

        points.push(`${intersectX},${intersectY}`);
        currentX = intersectX;
        currentY = intersectY;
    }

    return (
        <polyline 
            points={points.join(' ')}
            fill="none"
            stroke="white"
            strokeWidth="1.5"
            strokeDasharray="6 8"
            className="opacity-30"
        />
    );
  };

  return (
    <div className={cn("game-container shadow-2xl overflow-hidden touch-none select-none relative bg-black", isShaking && "shake")}>
      <div className="absolute top-0 left-0 right-0 p-4 z-10 flex justify-between items-center bg-black/60 backdrop-blur-xl border-b border-white/10">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Stage</span>
          <span className="text-2xl font-black text-primary">{gameState.level}</span>
        </div>
        
        <div className="flex flex-col items-center">
            <div className="flex items-center gap-1 mb-1">
                <Coins className="w-3 h-3 text-yellow-500" />
                <span className="text-xs font-bold text-white">{gameState.coins}</span>
            </div>
            <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-500" />
                <span className="text-xl font-bold text-white">{gameState.highScore}</span>
            </div>
        </div>

        <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Score</span>
            <span className="text-xl font-black text-white">{gameState.score}</span>
        </div>
      </div>

      <div 
        ref={containerRef}
        className="relative w-full h-full pt-20 overflow-hidden cursor-crosshair"
        onMouseDown={handleInteraction}
        onMouseMove={handleInteraction}
        onTouchStart={handleInteraction}
        onTouchMove={handleInteraction}
      >
        <svg className="w-full h-full pointer-events-none">
          {renderTrajectory()}

          {gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`} className={cn(bubble.isPopping && "bubble-pop", bubble.isFalling && "bubble-fall")}>
              <circle
                r={BUBBLE_RADIUS - 1}
                fill={bubble.type === 'rock' ? '#222' : (BUBBLE_COLOR_MAP[bubble.type as BubbleColor] || '#444')}
                className="bubble-shadow"
                stroke={bubble.type === 'rock' ? '#444' : 'rgba(255,255,255,0.05)'}
                strokeWidth={bubble.type === 'rock' ? 2 : 1}
              />
              <circle r={BUBBLE_RADIUS - 8} cx={-4} cy={-4} fill="white" fillOpacity={0.1} />
              {bubble.type === 'rock' && (
                  <path d="M-6,-6 L6,6 M-6,6 L6,-6" stroke="#555" strokeWidth="2" />
              )}
              {gameState.colorblindMode && bubble.type in BUBBLE_SYMBOL_MAP && (
                <text textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="14" fontWeight="bold" opacity={bubble.isPopping ? 0 : 1}>
                  {BUBBLE_SYMBOL_MAP[bubble.type as BubbleColor]}
                </text>
              )}
            </g>
          ))}

          {gameState.projectiles.map(p => (
            <g key={p.id} transform={`translate(${p.x},${p.y})`}>
              <circle
                r={BUBBLE_RADIUS + 1}
                fill={p.type === 'fireball' ? '#FF8E4D' : p.type === 'bomb' ? '#EC0A1E' : p.type === 'rainbow' ? 'white' : (BUBBLE_COLOR_MAP[p.type as BubbleColor] || '#444')}
                className={cn("bubble-shadow", (p.type === 'rainbow' || p.type === 'fireball') && "animate-rainbow")}
              />
            </g>
          ))}

          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - 60 : 540})`}>
            <circle r="40" fill="#080808" stroke="white" strokeOpacity="0.1" strokeWidth="1" />
            <circle
              r={BUBBLE_RADIUS}
              fill={activePowerup === 'fireball' ? '#FF8E4D' : activePowerup === 'bomb' ? '#EC0A1E' : activePowerup === 'rainbow' ? 'white' : (BUBBLE_COLOR_MAP[gameState.nextBubble as BubbleColor] || '#444')}
              className={cn("bubble-shadow transition-all duration-200 hover:scale-110 cursor-pointer", activePowerup === 'rainbow' && "animate-rainbow")}
            />
          </g>

          {comboText && (
              <text x={comboText.x} y={comboText.y - 45} textAnchor="middle" fill="white" fontSize="20" fontWeight="900" className="animate-bounce">
                  {comboText.text}
              </text>
          )}

          {scorePopups.map(p => (
              <text key={p.id} x={p.x} y={p.y} textAnchor="middle" fill="white" fontSize="16" fontWeight="bold" className="animate-float opacity-0">
                  {p.text}
              </text>
          ))}
        </svg>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-around items-center bg-black/80 backdrop-blur-xl border-t border-white/10">
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('rainbow')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl bg-white/5", activePowerup === 'rainbow' && "bg-white/20 border border-white")}
        >
          <Sparkles className={cn("w-6 h-6", gameState.powerups.rainbowCount > 0 ? "text-cyan-400" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.rainbowCount}</span>
        </Button>
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('fireball')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl bg-white/5", activePowerup === 'fireball' && "bg-orange-500/20 border border-orange-500")}
        >
          <Zap className={cn("w-6 h-6", gameState.powerups.fireballCount > 0 ? "text-orange-500" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.fireballCount}</span>
        </Button>
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('bomb')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl bg-white/5", activePowerup === 'bomb' && "bg-red-500/20 border border-red-500")}
        >
          <Bomb className={cn("w-6 h-6", gameState.powerups.bombCount > 0 ? "text-red-500" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.bombCount}</span>
        </Button>
        
        <div className="h-8 w-px bg-white/10" />

        <Button 
            disabled={isAiGenerating}
            onClick={() => setIsAiGenerating(true)}
            variant="default" className="flex flex-col gap-0 h-16 px-6 rounded-2xl bg-primary hover:bg-primary/90"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-[10px] font-black uppercase">Store</span>
        </Button>
      </div>

      {(gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-6">
          <Card className="w-full max-w-sm p-8 text-center border-white/10 bg-neutral-900 shadow-2xl">
            {gameState.isLevelComplete ? (
              <>
                <div className="w-20 h-20 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trophy className="w-10 h-10 text-yellow-500" />
                </div>
                <h2 className="text-4xl font-black mb-2 text-white italic uppercase tracking-tighter">VICTORY!</h2>
                <p className="text-muted-foreground mb-8">Stage {gameState.level} Cleared</p>
                <Button onClick={() => startNewGame(gameState.level + 1)} className="w-full py-8 text-xl font-black rounded-2xl bg-primary hover:bg-primary/90 uppercase tracking-widest">
                  Next Stage <ChevronRight className="ml-2 w-6 h-6" />
                </Button>
              </>
            ) : gameState.isGameOver ? (
              <>
                <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <RotateCcw className="w-10 h-10 text-red-500" />
                </div>
                <h2 className="text-4xl font-black mb-2 text-white italic uppercase tracking-tighter">FAILED</h2>
                <p className="text-muted-foreground mb-8">Final Score: {gameState.score}</p>
                <Button onClick={() => startNewGame(1)} className="w-full py-8 text-xl font-black rounded-2xl bg-red-600 hover:bg-red-500 uppercase tracking-widest">
                  Restart
                </Button>
              </>
            ) : (
              <>
                <div className="mb-8">
                   <div className="text-6xl font-black text-primary tracking-tighter italic">POPQUEST</div>
                   <p className="text-muted-foreground font-bold tracking-[0.3em] mt-2 opacity-50 uppercase text-[10px]">Arcade Challenge</p>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <Button onClick={() => setGameState(p => ({...p, isPaused: false}))} className="py-10 text-3xl font-black rounded-2xl bg-primary hover:bg-primary/90 uppercase tracking-widest">
                    <Play className="w-8 h-8 mr-3 fill-current" />
                    {gameState.score > 0 ? 'Resume' : 'Start'}
                  </Button>
                  <Button variant="outline" onClick={toggleColorblind} className="py-6 rounded-xl border-white/10 bg-white/5 font-bold">
                        {gameState.colorblindMode ? <EyeOff className="w-4 h-4 mr-2" /> : <Eye className="w-4 h-4 mr-2" />}
                        Accessibility Mode
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
