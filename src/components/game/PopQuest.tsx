"use client"

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  BUBBLE_COLOR_MAP, 
  BUBBLE_SYMBOL_MAP, 
  BubbleType, 
  BUBBLE_COLORS,
  BubbleColor
} from '@/lib/types';
import { 
  getBubblePosition, 
  GRID_WIDTH, 
  GRID_HEIGHT, 
  BUBBLE_RADIUS, 
  BUBBLE_DIAMETER,
  ROW_HEIGHT
} from '@/lib/game-engine';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  Trophy, 
  Play, 
  RotateCcw, 
  ChevronRight
} from 'lucide-react';
import * as Tone from 'tone';
import { cn } from '@/lib/utils';
import { usePopEngine } from '@/hooks/usePopEngine';
import { GameHUD, PowerUpBar } from './GameUI';
import { SettingsDialog } from './SettingsDialog';
import { StoreDialog } from './StoreDialog';
import { ParticleCanvas } from './ParticleCanvas';
import { GameOverlay } from './GameOverlay';
import { LeaderboardDialog } from './LeaderboardDialog';
import { CyberShooter, NextBubblePreview } from './CyberShooter';
import { ThreeScene } from './ThreeScene';
import { GameErrorBoundary } from './GameErrorBoundary';
import { initializeAdMob, showBanner, showInterstitial, showRewarded } from '@/lib/admob';
import { Capacitor } from '@capacitor/core';

const SHOOTER_Y_OFFSET = 260;

export default function PopQuest() {
  return (
    <GameErrorBoundary>
      <PopQuestContent />
    </GameErrorBoundary>
  );
}

function PopQuestContent() {
  const {
    gameState,
    setGameState,
    aimAngle,
    setAimAngle,
    activePowerup,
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
  } = usePopEngine();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [show3D, setShow3D] = useState(false);
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    console.log("PopQuest Mounting: Starting initialization sequence");
    try {
      setMounted(true);
      console.log("PopQuest: System mounted, checking platform: " + (Capacitor.isNativePlatform() ? "Native" : "Web"));
      
      if (Capacitor.isNativePlatform()) {
        console.log("PopQuest: Initializing AdMob...");
        initializeAdMob().then(() => {
          console.log("PopQuest: AdMob Initialized");
          showBanner().catch(err => console.warn("Banner show error caught", err));
        }).catch(err => {
          console.error("AdMob Init Error caught", err);
        });
      }
    } catch (err) {
      console.error("PopQuest Mount Logic Crash:", err);
      setMounted(true);
    }
  }, []);


  if (!mounted) return <div className="w-full h-full bg-black flex items-center justify-center"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;

  const handleWatchAd = () => {
    if (Capacitor.isNativePlatform()) {
      showRewarded(() => {
        setGameState(prev => ({
          ...prev,
          isGameOver: false,
          isPaused: false,
          coins: prev.coins + 50
        }));
      });
    } else {
      // Mock for web
      setGameState(prev => ({
        ...prev,
        isGameOver: false,
        isPaused: false,
        coins: prev.coins + 50
      }));
    }
  };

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
      </defs>
  ), []);

  const renderBubbleGroup = (type: BubbleType, radius: number) => {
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
    <div className={cn("game-container shadow-2xl overflow-hidden touch-none select-none relative bg-black", gameState.isProcessing && "shake")}>
      <GameHUD 
        gameState={gameState} 
        onOpenSettings={() => setSettingsOpen(true)} 
        onOpenStore={() => setStoreOpen(true)} 
      />

      <SettingsDialog 
        open={settingsOpen} 
        onOpenChange={setSettingsOpen}
        soundEnabled={soundEnabled}
        setSoundEnabled={setSoundEnabled}
        colorblindMode={gameState.colorblindMode}
        setColorblindMode={(v) => setGameState(p => ({...p, colorblindMode: v}))}
        zenMode={zenMode}
        setZenMode={setZenMode}
        show3D={show3D}
        setShow3D={setShow3D}
        onResetHighScore={() => {
          localStorage.removeItem('popQuestHighScore');
          setGameState(p => ({...p, highScore: 0}));
        }}
      />

      <StoreDialog 
        open={storeOpen} 
        onOpenChange={setStoreOpen} 
        coins={gameState.coins} 
        onBuy={buyPowerup} 
      />

      {/* Main Game Surface */}
      <div 
        ref={containerRef}
        className="relative w-full h-full pt-20 overflow-hidden cursor-crosshair bg-[radial-gradient(circle_at_top,_#1a1a1a_0%,_#000_100%)]"
        onMouseDown={handleInteraction}
        onMouseMove={handleInteraction}
        onTouchStart={handleInteraction}
        onTouchMove={handleInteraction}
      >
        {show3D && (
          <ThreeScene 
            bubbles={gameState.bubbles} 
            projectiles={gameState.projectiles} 
            onBubbleClick={() => {}} 
          />
        )}

        <ParticleCanvas 
            particles={gameState.bubbles.filter(b => b.isPopping).map(b => ({ x: b.x, y: b.y, color: BUBBLE_COLOR_MAP[b.type as BubbleColor] || '#FFF' }))} 
            onComplete={() => {}} 
        />
        
        <svg className="w-full h-full pointer-events-none overflow-visible relative z-10">
          {BubbleGradients}
          {renderDottedTrajectory()}
          
          {/* SVG Fallback Bubbles (Only show if 3D is off) */}
          {!show3D && gameState.bubbles.map(bubble => (
            <g key={bubble.id} transform={`translate(${bubble.x},${bubble.y})`} className={cn(bubble.isPopping && "bubble-pop", bubble.isFalling && "bubble-fall")}>
              {renderBubbleGroup(bubble.type, BUBBLE_RADIUS)}
            </g>
          ))}
          
          {!show3D && gameState.projectiles.map(p => (
            <g key={p.id} transform={`translate(${p.x},${p.y})`}>
              {renderBubbleGroup(p.type, BUBBLE_RADIUS)}
            </g>
          ))}

          {/* Elevated Shooter HUD */}
          <g transform={`translate(${containerRef.current?.clientWidth ? containerRef.current.clientWidth / 2 : 200}, ${containerRef.current?.clientHeight ? containerRef.current.clientHeight - SHOOTER_Y_OFFSET : 400})`}>
            <circle r="70" fill="rgba(255,255,255,0.02)" stroke="white" strokeOpacity="0.05" strokeDasharray="4 4" />
            <CyberShooter 
              angle={aimAngle || -Math.PI/2} 
              currentBubble={gameState.currentBubble} 
              nextBubble={gameState.nextBubble} 
              renderBubbleGroup={renderBubbleGroup} 
            />
            <NextBubblePreview 
              nextBubble={gameState.nextBubble} 
              renderBubbleGroup={renderBubbleGroup} 
            />
          </g>

          {scorePopups.map(p => (
              <text key={p.id} x={p.x} y={p.y} textAnchor="middle" fill="white" fontSize="20" fontWeight="900" className="animate-float opacity-0 drop-shadow-lg">
                  {p.text}
              </text>
          ))}
        </svg>
      </div>

      <PowerUpBar 
        powerups={gameState.powerups} 
        activePowerup={activePowerup} 
        onUsePowerup={usePowerup} 
        onOpenStore={() => setStoreOpen(true)} 
      />

      {/* Overlays */}
      {gameState.isLevelComplete && (
        <GameOverlay 
          type="win" 
          level={gameState.level} 
          score={gameState.score} 
          onAction={() => {
            if (Capacitor.isNativePlatform()) showInterstitial();
            startNewGame(gameState.level + 1);
          }} 
          onShare={() => {}} 
        />
      )}
      {gameState.isGameOver && (
        <GameOverlay 
          type="lose" 
          level={gameState.level} 
          score={gameState.score} 
          onAction={() => {
            if (Capacitor.isNativePlatform()) showInterstitial();
            startNewGame(1);
          }} 
          onWatchAd={handleWatchAd}
        />
      )}
      {gameState.isPaused && (
        <GameOverlay 
          type="pause" 
          level={gameState.level} 
          score={gameState.score} 
          onAction={() => {
            if (Capacitor.isNativePlatform()) showInterstitial();
            if (!audioInitialized.current) {
                Tone.start();
                audioInitialized.current = true;
            }
            if (gameState.bubbles.length === 0) {
              startNewGame(gameState.level);
            } else {
              setGameState(p => ({...p, isPaused: false}));
            }
          }} 
        />
      )}

      <LeaderboardDialog 
        open={leaderboardOpen} 
        onOpenChange={setLeaderboardOpen} 
      />
    </div>
  );
}
