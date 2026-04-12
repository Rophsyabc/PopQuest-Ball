"use client"

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  Trophy, 
  Play, 
  RotateCcw, 
  Eye, 
  EyeOff, 
  Zap, 
  Bomb, 
  Coins,
  Sparkles,
  ChevronRight,
  ShoppingCart,
  Settings,
  Volume2,
  VolumeX,
  Trash2
} from 'lucide-react';
import * as Tone from 'tone';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const SHOOTER_Y_OFFSET = 260; // Increased to ensure complete clearance of footer

export default function PopQuest() {
  const [gameState, setGameState] = useState<GameState>({
    level: 1,
    score: 0,
    highScore: 0,
    bubbles: [],
    currentBubble: getRandomColor(),
    nextBubble: getRandomColor(),
    projectiles: [],
    isGameOver: false,
    isPaused: true,
    isLevelComplete: false,
    isProcessing: false,
    consecutivePops: 0,
    coins: 500, // Starting bonus
    colorblindMode: false,
    powerups: { fireballCount: 3, bombCount: 2, rainbowCount: 1 }
  });

  const [aimAngle, setAimAngle] = useState<number | null>(null);
  const [activePowerup, setActivePowerup] = useState<'fireball' | 'bomb' | 'rainbow' | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [comboText, setComboText] = useState<{text: string, x: number, y: number} | null>(null);
  const [scorePopups, setScorePopups] = useState<{id: string, text: string, x: number, y: number}[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  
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
    if (!audioInitialized.current || !soundEnabled) return;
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

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 200);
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

    const projectileType = activePowerup || gameState.currentBubble;

    setGameState(prev => ({
      ...prev,
      projectiles: [{
        id: `p-${Date.now()}`,
        type: projectileType,
        x: (containerRef.current?.clientWidth || 400) / 2,
        y: (containerRef.current?.clientHeight || 600) - SHOOTER_Y_OFFSET,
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

  const update = useCallback(() => {
    if (gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) return;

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
          cluster = getExplosionCluster(newBubble, tempBubbles, p.type === 'fireball' ? 4.5 : 2.8);
          scoreAdd = cluster.length * (p.type === 'fireball' ? 40 : 30);
        } else {
          cluster = findMatchingCluster(newBubble, tempBubbles);
          if (cluster.length >= 3) {
            playSound('pop');
            scoreAdd = cluster.length * 15;
            const remainingAfterPop = tempBubbles.filter(b => !cluster.some(c => c.id === b.id));
            floaters = findFloatingBubbles(remainingAfterPop);
            scoreAdd += floaters.length * 50;
          }
        }

        const multiplier = Math.min(10, 1 + Math.floor(prev.consecutivePops / 2));
        scoreAdd *= multiplier;

        if (scoreAdd > 0) {
            const popupId = `s-${Date.now()}`;
            setScorePopups(s => [...s, { id: popupId, text: `+${scoreAdd}`, x: newBubble.x, y: newBubble.y }]);
            setTimeout(() => setScorePopups(s => s.filter(i => i.id !== popupId)), 1000);
        }

        const isGameOver = targetRow >= GRID_HEIGHT - 1;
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
  }, [gameState.isPaused, gameState.isGameOver, gameState.isLevelComplete, gameState.isProcessing, soundEnabled]);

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
    const shooterY = rect.height - SHOOTER_Y_OFFSET;

    let angle = Math.atan2(mouseY - shooterY, mouseX - shooterX);
    if (angle > -0.1) angle = -0.1;
    if (angle < -Math.PI + 0.1) angle = -Math.PI + 0.1;
    
    if (e.type === 'mousedown' || e.type === 'touchstart') {
        shootProjectile(angle);
    } else {
        setAimAngle(angle);
    }
  };

  const usePowerup = (type: 'fireball' | 'bomb' | 'rainbow') => {
    const countKey = `${type}Count` as keyof typeof gameState.powerups;
    if (gameState.powerups[countKey] > 0) {
        setActivePowerup(activePowerup === type ? null : type);
        playSound('powerup');
    } else {
        toast({ variant: "destructive", title: "Out of Power-ups", description: "Visit the store to restock!" });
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
          toast({ title: "Purchase Success!", description: `Added 1 ${type} to your stash.` });
      } else {
          toast({ variant: "destructive", title: "Not enough coins!", description: "Pop more bubbles to earn coins." });
      }
  };

  const renderDottedTrajectory = () => {
    if (aimAngle === null || gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete || gameState.isProcessing) return null;
    
    const width = containerRef.current?.clientWidth || 400;
    const startX = width / 2;
    const startY = (containerRef.current?.clientHeight || 600) - SHOOTER_Y_OFFSET;
    
    const points: {x: number, y: number}[] = [];
    let currentX = startX;
    let currentY = startY;
    let currentAngle = aimAngle;
    const step = 28;
    const maxSteps = 12;

    const currentType = activePowerup || gameState.currentBubble;
    const colorKey = currentType as BubbleColor;
    const trajectoryColor = currentType === 'rainbow' ? 'white' : (BUBBLE_COLOR_MAP[colorKey] || 'white');

    for (let i = 0; i < maxSteps; i++) {
        currentX += Math.cos(currentAngle) * step;
        currentY += Math.sin(currentAngle) * step;
        if (currentX - BUBBLE_RADIUS <= 0 || currentX + BUBBLE_RADIUS >= width) {
            currentAngle = Math.PI - currentAngle;
        }
        if (currentY < 0) break;
        points.push({x: currentX, y: currentY});
    }

    return points.map((p, i) => (
        <circle 
            key={i} 
            cx={p.x} 
            cy={p.y} 
            r={3.5 - (i * 0.15)} 
            fill={trajectoryColor} 
            fillOpacity={0.8 - (i * 0.05)} 
        />
    ));
  };

  const BubbleGradients = useMemo(() => (
      <defs>
          {BUBBLE_COLORS.map(color => (
              <radialGradient key={color} id={`grad-${color}`} cx="35%" cy="35%" r="65%" fx="30%" fy="30%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                  <stop offset="15%" stopColor="#FFFFFF" stopOpacity="0.6" />
                  <stop offset="45%" stopColor={BUBBLE_COLOR_MAP[color]} />
                  <stop offset="100%" stopColor="#000000" stopOpacity="0.6" />
              </radialGradient>
          ))}
          <radialGradient id="grad-fireball" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFF7E6" stopOpacity="0.95" />
              <stop offset="30%" stopColor="#FF9F43" />
              <stop offset="100%" stopColor="#EE5253" />
          </radialGradient>
          <radialGradient id="grad-bomb" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.8" />
              <stop offset="40%" stopColor="#4834d4" />
              <stop offset="100%" stopColor="#130f40" />
          </radialGradient>
          <radialGradient id="grad-rock" cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#BDC3C7" />
              <stop offset="100%" stopColor="#2C3E50" />
          </radialGradient>
          <filter id="soft-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="glow"/>
              <feBlend in="SourceGraphic" in2="glow" mode="normal" />
          </filter>
      </defs>
  ), []);

  const renderBubbleGroup = (type: BubbleType, radius: number, isPopping: boolean = false) => {
      const colorKey = type as BubbleColor;
      return (
        <>
          <circle
            r={radius - 0.5}
            fill={type === 'rock' ? 'url(#grad-rock)' : type === 'fireball' ? 'url(#grad-fireball)' : type === 'bomb' ? 'url(#grad-bomb)' : type === 'rainbow' ? 'white' : `url(#grad-${type})`}
            className={cn(type === 'rainbow' && "animate-rainbow")}
          />
          <ellipse cx={-radius/2.5} cy={-radius/2.5} rx={radius/2.2} ry={radius/3.2} fill="white" fillOpacity="0.6" />
          <circle cx={-radius/1.8} cy={-radius/1.8} r={radius/8} fill="white" fillOpacity="0.85" />
          
          {gameState.colorblindMode && type in BUBBLE_SYMBOL_MAP && (
            <text textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="16" fontWeight="900" opacity={0.6}>
              {BUBBLE_SYMBOL_MAP[colorKey]}
            </text>
          )}
        </>
      );
  };

  return (
    <div className={cn("game-container shadow-2xl overflow-hidden touch-none select-none relative bg-black", isShaking && "shake")}>
      {/* Header UI */}
      <div className="absolute top-0 left-0 right-0 p-4 z-10 flex justify-between items-center bg-black/70 backdrop-blur-2xl border-b border-white/5">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Stage</span>
          <span className="text-2xl font-black text-primary leading-none">{gameState.level}</span>
        </div>
        
        <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5 mb-1">
                <Coins className="w-4 h-4 text-yellow-500 fill-current" />
                <span className="text-sm font-black text-white">{gameState.coins}</span>
            </div>
            <div className="flex items-center gap-2 opacity-80">
                <Trophy className="w-3.5 h-3.5 text-yellow-500" />
                <span className="text-sm font-bold text-white/90">{gameState.highScore}</span>
            </div>
        </div>

        <Dialog>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full bg-white/5 hover:bg-white/10">
                    <Settings className="w-5 h-5 text-white" />
                </Button>
            </DialogTrigger>
            <DialogContent className="bg-neutral-900 border-white/10 text-white">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-black uppercase italic">Settings</DialogTitle>
                </DialogHeader>
                <div className="space-y-6 py-4">
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl">
                        <div className="flex items-center gap-3">
                            {soundEnabled ? <Volume2 /> : <VolumeX />}
                            <span className="font-bold">Sound Effects</span>
                        </div>
                        <Button variant={soundEnabled ? "default" : "outline"} onClick={() => setSoundEnabled(!soundEnabled)}>
                            {soundEnabled ? "ON" : "OFF"}
                        </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl">
                        <div className="flex items-center gap-3">
                            <Eye />
                            <span className="font-bold">Colorblind Symbols</span>
                        </div>
                        <Button variant={gameState.colorblindMode ? "default" : "outline"} onClick={() => setGameState(p => ({...p, colorblindMode: !p.colorblindMode}))}>
                            {gameState.colorblindMode ? "ON" : "OFF"}
                        </Button>
                    </div>
                    <Button variant="destructive" className="w-full py-6 rounded-2xl font-bold gap-2" onClick={() => {
                        localStorage.removeItem('popQuestHighScore');
                        setGameState(p => ({...p, highScore: 0}));
                        toast({ title: "Progress Reset", description: "Your high score has been cleared." });
                    }}>
                        <Trash2 className="w-4 h-4" /> Reset High Score
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
      </div>

      {/* Main Game Surface */}
      <div 
        ref={containerRef}
        className="relative w-full h-full pt-20 overflow-hidden cursor-crosshair bg-[radial-gradient(circle_at_top,_#1a1a1a_0%,_#000_100%)]"
        onMouseDown={handleInteraction}
        onMouseMove={handleInteraction}
        onTouchStart={handleInteraction}
        onTouchMove={handleInteraction}
      >
        <svg className="w-full h-full pointer-events-none overflow-visible">
          {BubbleGradients}
          {renderDottedTrajectory()}
          {gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`} className={cn(bubble.isPopping && "bubble-pop", bubble.isFalling && "bubble-fall")}>
              {renderBubbleGroup(bubble.type, BUBBLE_RADIUS, !!bubble.isPopping)}
            </g>
          ))}
          {gameState.projectiles.map(p => (
            <g key={p.id} transform={`translate(${p.x},${p.y})`}>
              {renderBubbleGroup(p.type, BUBBLE_RADIUS)}
            </g>
          ))}

          {/* Elevated Shooter HUD */}
          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - SHOOTER_Y_OFFSET : 400})`}>
            <circle r="60" fill="rgba(255,255,255,0.03)" stroke="white" strokeOpacity="0.1" strokeWidth="2" />
            <g>
              {renderBubbleGroup(activePowerup || gameState.currentBubble, BUBBLE_RADIUS + 5)}
              <text y="-40" textAnchor="middle" fill="white" fillOpacity="0.5" fontSize="10" fontWeight="bold" className="uppercase tracking-widest">Active</text>
            </g>
          </g>

          {scorePopups.map(p => (
              <text key={p.id} x={p.x} y={p.y} textAnchor="middle" fill="white" fontSize="20" fontWeight="900" className="animate-float opacity-0 drop-shadow-lg">
                  {p.text}
              </text>
          ))}
        </svg>
      </div>

      {/* Footer Power-up Bar */}
      <div className="absolute bottom-0 left-0 right-0 p-4 pb-8 flex justify-around items-center bg-black/80 backdrop-blur-3xl border-t border-white/5 z-20">
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('rainbow')}
            className={cn("flex flex-col gap-0.5 h-16 w-16 rounded-3xl bg-white/5", activePowerup === 'rainbow' && "bg-white/20 scale-110 shadow-[0_0_15px_rgba(255,255,255,0.3)]")}
        >
          <Sparkles className={cn("w-6 h-6", gameState.powerups.rainbowCount > 0 ? "text-cyan-400" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.rainbowCount}</span>
        </Button>
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('fireball')}
            className={cn("flex flex-col gap-0.5 h-16 w-16 rounded-3xl bg-white/5", activePowerup === 'fireball' && "bg-orange-500/20 scale-110 shadow-[0_0_15px_rgba(255,165,0,0.3)]")}
        >
          <Zap className={cn("w-6 h-6", gameState.powerups.fireballCount > 0 ? "text-orange-400" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.fireballCount}</span>
        </Button>
        <Button 
            variant="ghost" 
            onClick={() => usePowerup('bomb')}
            className={cn("flex flex-col gap-0.5 h-16 w-16 rounded-3xl bg-white/5", activePowerup === 'bomb' && "bg-red-500/20 scale-110 shadow-[0_0_15px_rgba(255,0,0,0.3)]")}
        >
          <Bomb className={cn("w-6 h-6", gameState.powerups.bombCount > 0 ? "text-red-500" : "text-muted-foreground")} />
          <span className="text-[10px] font-black">{gameState.powerups.bombCount}</span>
        </Button>
        
        <div className="h-8 w-[1px] bg-white/10 mx-2" />

        <Dialog>
            <DialogTrigger asChild>
                <Button className="flex flex-col gap-0 h-16 px-8 rounded-3xl bg-primary hover:bg-primary/90 shadow-[0_4px_15px_rgba(255,100,0,0.4)]">
                    <ShoppingCart className="w-5 h-5 mb-0.5" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Store</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="bg-neutral-900 border-white/10 text-white max-w-sm">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-black uppercase italic text-center">Power-up Store</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <Sparkles className="text-cyan-400" />
                            <div>
                                <p className="font-bold">Rainbow Ball</p>
                                <p className="text-[10px] text-muted-foreground">Matches any color</p>
                            </div>
                        </div>
                        <Button onClick={() => buyPowerup('rainbow', 300)} size="sm" className="gap-1.5 rounded-xl font-black">
                            300 <Coins className="w-3 h-3 fill-current" />
                        </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <Zap className="text-orange-400" />
                            <div>
                                <p className="font-bold">Fireball</p>
                                <p className="text-[10px] text-muted-foreground">Clears a large path</p>
                            </div>
                        </div>
                        <Button onClick={() => buyPowerup('fireball', 200)} size="sm" className="gap-1.5 rounded-xl font-black">
                            200 <Coins className="w-3 h-3 fill-current" />
                        </Button>
                    </div>
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <Bomb className="text-red-500" />
                            <div>
                                <p className="font-bold">Mega Bomb</p>
                                <p className="text-[10px] text-muted-foreground">Explosive blast</p>
                            </div>
                        </div>
                        <Button onClick={() => buyPowerup('bomb', 150)} size="sm" className="gap-1.5 rounded-xl font-black">
                            150 <Coins className="w-3 h-3 fill-current" />
                        </Button>
                    </div>
                    <p className="text-center text-[10px] text-muted-foreground italic">Current Balance: {gameState.coins} Coins</p>
                </div>
            </DialogContent>
        </Dialog>
      </div>

      {/* Game Over / Pause Overlays */}
      {(gameState.isPaused || gameState.isGameOver || gameState.isLevelComplete) && (
        <div className="absolute inset-0 bg-black/95 backdrop-blur-lg z-50 flex items-center justify-center p-6">
          <Card className="w-full max-w-sm p-8 text-center border-white/5 bg-neutral-900 shadow-[0_0_40px_rgba(0,0,0,0.8)]">
            {gameState.isLevelComplete ? (
              <>
                <div className="w-24 h-24 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trophy className="w-12 h-12 text-yellow-500" />
                </div>
                <h2 className="text-5xl font-black mb-2 text-white italic uppercase tracking-tighter">SUCCESS!</h2>
                <p className="text-muted-foreground font-bold tracking-[0.4em] mb-10 text-[10px] uppercase">Stage {gameState.level} Cleared</p>
                <Button onClick={() => startNewGame(gameState.level + 1)} className="w-full py-10 text-2xl font-black rounded-3xl bg-primary hover:bg-primary/90 uppercase tracking-[0.2em] shadow-[0_8px_25px_rgba(255,100,0,0.4)]">
                  Next <ChevronRight className="ml-2 w-8 h-8" />
                </Button>
              </>
            ) : gameState.isGameOver ? (
              <>
                <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <RotateCcw className="w-12 h-12 text-red-500" />
                </div>
                <h2 className="text-5xl font-black mb-2 text-white italic uppercase tracking-tighter">FAILED</h2>
                <p className="text-muted-foreground font-bold tracking-[0.4em] mb-10 text-[10px] uppercase">Final: {gameState.score}</p>
                <Button onClick={() => startNewGame(1)} className="w-full py-10 text-2xl font-black rounded-3xl bg-red-600 hover:bg-red-500 uppercase tracking-[0.2em]">
                  Restart
                </Button>
              </>
            ) : (
              <>
                <div className="mb-10 group cursor-default">
                   <div className="text-7xl font-black text-primary tracking-tighter italic drop-shadow-[0_0_25px_rgba(255,100,0,0.6)] group-hover:scale-105 transition-transform duration-500">POPQUEST</div>
                   <p className="text-muted-foreground font-black tracking-[0.5em] mt-3 opacity-60 uppercase text-[10px]">Neon Arcade HD</p>
                </div>
                <Button onClick={() => {
                    if (!audioInitialized.current) {
                        Tone.start();
                        audioInitialized.current = true;
                    }
                    setGameState(p => ({...p, isPaused: false}));
                }} className="w-full py-12 text-4xl font-black rounded-3xl bg-primary hover:bg-primary/90 uppercase tracking-[0.2em] shadow-[0_10px_30px_rgba(255,100,0,0.5)]">
                  <Play className="w-10 h-10 mr-4 fill-current" />
                  {gameState.score > 0 ? 'Resume' : 'Start'}
                </Button>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
