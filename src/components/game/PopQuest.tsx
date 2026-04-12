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
  ArrowUp,
  Sparkles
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
  
  const containerRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(null);
  const audioInitialized = useRef(false);

  const playSound = (type: 'pop' | 'shoot' | 'win' | 'fail' | 'powerup' | 'explode') => {
    if (!audioInitialized.current) return;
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
  };

  const loadHighScore = useCallback(() => {
    const saved = localStorage.getItem('popQuestHighScore');
    if (saved) {
      setGameState(prev => ({ ...prev, highScore: parseInt(saved) }));
    }
  }, []);

  const saveHighScore = useCallback((score: number) => {
    const currentHigh = parseInt(localStorage.getItem('popQuestHighScore') || '0');
    if (score > currentHigh) {
      localStorage.setItem('popQuestHighScore', score.toString());
      setGameState(prev => ({ ...prev, highScore: score }));
    }
  }, []);

  const checkDailyReward = useCallback(() => {
    const lastReward = localStorage.getItem('lastPopQuestReward');
    const today = new Date().toDateString();
    
    if (lastReward !== today) {
      const bonus = 100;
      setGameState(prev => ({ ...prev, coins: prev.coins + bonus }));
      localStorage.setItem('lastPopQuestReward', today);
      toast({
        title: "Daily Bonus!",
        description: `Logged in! +${bonus} coins.`,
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
    loadHighScore();
    checkDailyReward();
  }, [checkDailyReward, loadHighScore]);

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 200);
  };

  const toggleColorblind = () => {
    setGameState(prev => ({ ...prev, colorblindMode: !prev.colorblindMode }));
  };

  const handleAiLevel = async () => {
    if (gameState.coins < 50) {
        toast({ title: "Not enough coins", description: "AI levels cost 50 coins." });
        return;
    }
    setIsAiGenerating(true);
    try {
      const aiLevel = await generateChallengeLevel({
        levelNumber: gameState.level,
        difficulty: gameState.level > 5 ? 'hard' : 'medium',
        availableBubbleColors: BUBBLE_COLORS,
        gridWidth: GRID_WIDTH,
        gridHeight: GRID_HEIGHT,
        specialBubbleTypesAllowed: true,
        maxSpecialBubbles: 5
      });
      
      const newBubbles: BubbleData[] = [];
      aiLevel.bubbleGrid.forEach((row, r) => {
        row.forEach((type, c) => {
          if (type !== 'empty') {
            const { x, y } = getBubblePosition(r, c);
            newBubbles.push({
              id: `ai-${r}-${c}-${Date.now()}`,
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
        coins: prev.coins - 50,
        isPaused: false,
        isGameOver: false,
        isLevelComplete: false
      }));
      toast({ title: "AI Level Loaded", description: "Spent 50 coins to generate a challenge." });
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

    const speed = 14;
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
          if (dist < BUBBLE_DIAMETER * 0.85) {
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
          playSound('explode');
          triggerShake();
          const cluster = getExplosionCluster(newBubble, newBubbles, 2.5);
          popsCount = cluster.length;
          scoreAdd = popsCount * 20;
          newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
        } else if (p.type === 'fireball') {
          playSound('explode');
          triggerShake();
          const cluster = getExplosionCluster(newBubble, newBubbles, 4.5);
          popsCount = cluster.length;
          scoreAdd = popsCount * 25;
          newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
        } else {
          const cluster = findMatchingCluster(newBubble, newBubbles);
          if (cluster.length >= 3) {
            playSound('pop');
            popsCount = cluster.length;
            scoreAdd = popsCount * 10;
            // Mark for animation
            newBubbles = newBubbles.map(b => cluster.some(c => c.id === b.id) ? { ...b, isPopping: true } : b);
            
            // Filter after a small delay would be nice, but for engine logic we remove them
            newBubbles = newBubbles.filter(b => !cluster.some(c => c.id === b.id));
            
            const floaters = findFloatingBubbles(newBubbles);
            if (floaters.length > 0) {
              droppedCount = floaters.length;
              scoreAdd += droppedCount * 30;
              newBubbles = newBubbles.filter(b => !floaters.some(f => f.id === b.id));
            }
          }
        }

        const newConsecutive = popsCount > 0 ? prev.consecutivePops + 1 : 0;
        const multiplier = Math.min(5, 1 + Math.floor(newConsecutive / 3));
        scoreAdd *= multiplier;

        if (popsCount >= 3) {
            setComboText({ text: `X${multiplier} COMBO!`, x: newBubble.x, y: newBubble.y });
            setTimeout(() => setComboText(null), 1000);
        }

        // Progression rewards
        let { fireballCount, bombCount, rainbowCount } = prev.powerups;
        if (newConsecutive === 5) {
            rainbowCount++;
            playSound('powerup');
            toast({ title: "Rainbow Earned!", description: "Wildcard bubble added!" });
        }
        if (droppedCount >= 8) {
            bombCount++;
            playSound('powerup');
        }

        const isComplete = newBubbles.filter(b => b.type !== 'rock').length === 0;
        if (isComplete) {
            playSound('win');
            saveHighScore(prev.score + scoreAdd);
        }

        return {
          ...prev,
          bubbles: newBubbles,
          projectiles: [],
          score: prev.score + scoreAdd,
          isLevelComplete: isComplete,
          isGameOver: targetRow > GRID_HEIGHT - 2,
          consecutivePops: newConsecutive,
          powerups: { fireballCount, bombCount, rainbowCount }
        };
      }

      return { ...prev, projectiles: updatedProjectiles };
    });

    requestRef.current = requestAnimationFrame(update);
  }, [gameState.isPaused, gameState.isGameOver, saveHighScore]);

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

    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;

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

  const usePowerup = (type: 'fireball' | 'bomb' | 'rainbow') => {
    if (gameState.powerups[`${type}Count` as keyof typeof gameState.powerups] > 0) {
        setActivePowerup(activePowerup === type ? null : type);
    }
  };

  return (
    <div className={cn("game-container shadow-2xl overflow-hidden touch-none select-none relative bg-black", isShaking && "shake")}>
      {/* HUD - TOP */}
      <div className="absolute top-0 left-0 right-0 p-4 z-10 flex justify-between items-center bg-black/60 backdrop-blur-xl border-b border-white/10">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Stage</span>
          <span className="text-2xl font-black text-primary font-headline">{gameState.level}</span>
        </div>
        
        <div className="flex flex-col items-center">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Record</span>
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-yellow-500" />
            <span className="text-xl font-bold font-headline text-white">{Math.max(gameState.score, gameState.highScore)}</span>
          </div>
        </div>

        <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Current</span>
            <span className="text-xl font-black text-white">{gameState.score}</span>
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
                x2={(containerRef.current?.clientWidth || 400) / 2 + Math.cos(aimAngle) * 800}
                y2={(containerRef.current?.clientHeight || 600) - 60 + Math.sin(aimAngle) * 800}
                stroke="white"
                strokeWidth="1.5"
                strokeDasharray="6 8"
                className="opacity-40"
             />
          )}

          {/* Static Bubbles */}
          {gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`} className={cn(bubble.isPopping && "bubble-pop")}>
              <circle
                r={BUBBLE_RADIUS - 2}
                fill={bubble.type === 'rock' ? '#333' : (BUBBLE_COLOR_MAP[bubble.type as BubbleColor] || '#555')}
                className="transition-all duration-300 bubble-shadow"
                stroke={bubble.type === 'rock' ? '#555' : 'rgba(255,255,255,0.1)'}
                strokeWidth={bubble.type === 'rock' ? 3 : 1}
              />
              <circle r={BUBBLE_RADIUS - 8} cx={-4} cy={-4} fill="white" fillOpacity={0.15} />
              {bubble.type === 'rock' && (
                  <path d="M-8,-8 L8,8 M-8,8 L8,-8" stroke="#444" strokeWidth="3" />
              )}
              {gameState.colorblindMode && bubble.type in BUBBLE_SYMBOL_MAP && (
                <text textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="16" fontWeight="black">
                  {BUBBLE_SYMBOL_MAP[bubble.type as BubbleColor]}
                </text>
              )}
            </g>
          ))}

          {/* Projectiles */}
          {gameState.projectiles.map(p => (
            <g key={p.id} transform={`translate(${p.x},${p.y})`}>
              <circle
                r={BUBBLE_RADIUS + 2}
                fill={p.type === 'fireball' ? '#FF8E4D' : p.type === 'bomb' ? '#EC0A1E' : p.type === 'rainbow' ? 'none' : (BUBBLE_COLOR_MAP[p.type as BubbleColor] || '#555')}
                className={cn("bubble-shadow", p.type === 'rainbow' && "animate-rainbow")}
              />
              {p.type === 'rainbow' && (
                  <circle r={BUBBLE_RADIUS} className="animate-rainbow" />
              )}
              {(p.type === 'fireball' || p.type === 'bomb') && (
                  <circle r={BUBBLE_RADIUS + 4} fill="none" stroke="white" strokeWidth="2" className="animate-pulse" />
              )}
            </g>
          ))}

          {/* Shooter Base */}
          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - 60 : 540})`}>
            <circle r="45" fill="#0a0a0a" stroke="white" strokeOpacity="0.1" strokeWidth="2" />
            <circle
              r={BUBBLE_RADIUS}
              fill={activePowerup === 'fireball' ? '#FF8E4D' : activePowerup === 'bomb' ? '#EC0A1E' : activePowerup === 'rainbow' ? 'white' : (BUBBLE_COLOR_MAP[gameState.nextBubble as BubbleColor] || '#555')}
              className={cn("bubble-shadow animate-float", activePowerup === 'rainbow' && "animate-rainbow")}
            />
          </g>

          {/* Combo Text */}
          {comboText && (
              <text x={comboText.x} y={comboText.y - 40} textAnchor="middle" fill="white" fontSize="24" fontWeight="black" className="animate-bounce">
                  {comboText.text}
              </text>
          )}
        </svg>
      </div>

      {/* FOOTER - POWERUPS */}
      <div className="absolute bottom-0 left-0 right-0 p-4 flex justify-around items-center bg-black/80 backdrop-blur-xl border-t border-white/10">
        <Button 
            variant="outline" 
            onClick={() => usePowerup('rainbow')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl border-white/10 bg-white/5", activePowerup === 'rainbow' && "border-white bg-white/20 scale-110")}
        >
          <Sparkles className={cn("w-6 h-6", gameState.powerups.rainbowCount > 0 ? "text-cyan-400" : "text-muted-foreground")} />
          <span className="text-[10px] font-black text-white">{gameState.powerups.rainbowCount}</span>
        </Button>
        <Button 
            variant="outline" 
            onClick={() => usePowerup('fireball')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl border-white/10 bg-white/5", activePowerup === 'fireball' && "border-orange-500 bg-orange-500/20 scale-110")}
        >
          <Zap className={cn("w-6 h-6", gameState.powerups.fireballCount > 0 ? "text-orange-500" : "text-muted-foreground")} />
          <span className="text-[10px] font-black text-white">{gameState.powerups.fireballCount}</span>
        </Button>
        <Button 
            variant="outline" 
            onClick={() => usePowerup('bomb')}
            className={cn("flex flex-col gap-0 h-16 w-16 rounded-2xl border-white/10 bg-white/5", activePowerup === 'bomb' && "border-red-500 bg-red-500/20 scale-110")}
        >
          <Bomb className={cn("w-6 h-6", gameState.powerups.bombCount > 0 ? "text-red-500" : "text-muted-foreground")} />
          <span className="text-[10px] font-black text-white">{gameState.powerups.bombCount}</span>
        </Button>
        
        <div className="h-10 w-px bg-white/10" />

        <Button 
            disabled={isAiGenerating}
            onClick={handleAiLevel}
            variant="default" className="flex flex-col gap-0 h-16 px-6 rounded-2xl bg-primary hover:bg-primary/90 shadow-xl shadow-primary/30"
        >
          {isAiGenerating ? <RotateCcw className="w-6 h-6 animate-spin" /> : <ArrowUp className="w-6 h-6 text-white" />}
          <span className="text-[10px] font-black uppercase text-white">AI Level</span>
        </Button>
      </div>

      {/* OVERLAYS */}
      {(gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) && (
        <div className="absolute inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-6">
          <Card className="w-full max-w-sm p-10 text-center animate-in zoom-in-95 duration-300 border-white/10 bg-neutral-900 shadow-[0_0_50px_rgba(0,0,0,1)]">
            {gameState.isLevelComplete ? (
              <>
                <div className="w-24 h-24 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trophy className="w-12 h-12 text-yellow-500" />
                </div>
                <h2 className="text-4xl font-black mb-2 font-headline text-white italic uppercase tracking-tighter">VICTORY!</h2>
                <p className="text-muted-foreground mb-8 font-bold text-xl">Score: {gameState.score}</p>
                <Button onClick={() => startNewGame(gameState.level + 1)} className="w-full py-8 text-2xl rounded-3xl bg-primary hover:bg-primary/90 font-black shadow-lg shadow-primary/40 uppercase tracking-widest">
                  Continue
                </Button>
              </>
            ) : gameState.isGameOver ? (
              <>
                <div className="w-24 h-24 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <RotateCcw className="w-12 h-12 text-red-500" />
                </div>
                <h2 className="text-4xl font-black mb-2 font-headline text-white italic uppercase tracking-tighter">CRASHED</h2>
                <p className="text-muted-foreground mb-8">Final Score: {gameState.score}</p>
                <Button onClick={() => startNewGame(1)} className="w-full py-8 text-2xl rounded-3xl bg-red-600 hover:bg-red-500 font-black shadow-lg shadow-red-500/40 uppercase tracking-widest">
                  Replay
                </Button>
              </>
            ) : (
              <>
                <div className="mb-8">
                   <div className="text-7xl font-black text-primary font-headline tracking-tighter italic scale-y-125">POPQUEST</div>
                   <p className="text-muted-foreground font-bold tracking-[0.3em] mt-4 opacity-60">ARCADE CHALLENGE</p>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <Button onClick={() => setGameState(p => ({...p, isPaused: false}))} className="py-10 text-3xl rounded-3xl bg-primary hover:bg-primary/90 shadow-2xl shadow-primary/40 font-black tracking-widest uppercase">
                    <Play className="w-8 h-8 mr-3 fill-current" />
                    {gameState.score > 0 ? 'Resume' : 'Play'}
                  </Button>
                  <div className="flex justify-between items-center gap-4 mt-4">
                    <Button variant="ghost" onClick={toggleColorblind} className="flex-1 py-6 rounded-2xl bg-white/5 border border-white/10 font-bold">
                        {gameState.colorblindMode ? <EyeOff className="w-5 h-5 mr-2" /> : <Eye className="w-5 h-5 mr-2" />}
                        Mode
                    </Button>
                    <Button variant="ghost" className="flex-1 py-6 rounded-2xl bg-white/5 border border-white/10 font-bold">
                        <Info className="w-5 h-5 mr-2" />
                        Help
                    </Button>
                  </div>
                </div>
                
                <div className="mt-12 flex justify-between items-center px-6">
                    <div className="flex flex-col items-center">
                        <Coins className="w-8 h-8 text-yellow-500 mb-1" />
                        <span className="text-lg font-black text-white">{gameState.coins}</span>
                    </div>
                    <div className="flex flex-col items-center opacity-40">
                        <Home className="w-8 h-8 text-muted-foreground mb-1" />
                        <span className="text-[10px] uppercase font-black text-muted-foreground">Home</span>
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
