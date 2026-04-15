import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, RotateCcw, Play, ChevronRight, Share2 } from 'lucide-react';

interface GameOverlayProps {
  type: 'pause' | 'win' | 'lose';
  level: number;
  score: number;
  onAction: () => void;
  onWatchAd?: () => void;
  onShare?: () => void;
}

export const GameOverlay = ({ type, level, score, onAction, onWatchAd, onShare }: GameOverlayProps) => {
  const isWin = type === 'win';
  const isLoss = type === 'lose';
  const isPause = type === 'pause';

  return (
    <div className="absolute inset-0 bg-black/95 backdrop-blur-lg z-50 flex items-center justify-center p-6 transition-all duration-500 animate-in fade-in zoom-in">
      <Card className="w-full max-w-sm p-8 text-center border-white/5 bg-neutral-900 shadow-[0_0_50px_rgba(0,0,0,0.8)] glass overflow-hidden relative">
        {/* Glow Background Decoration */}
        <div className={`absolute -top-20 -left-20 w-40 h-40 rounded-full blur-[80px] ${isWin ? 'bg-yellow-500/20' : isLoss ? 'bg-red-500/20' : 'bg-primary/20'}`} />
        <div className={`absolute -bottom-20 -right-20 w-40 h-40 rounded-full blur-[80px] ${isWin ? 'bg-orange-500/20' : isLoss ? 'bg-accent/20' : 'bg-secondary/20'}`} />

        <div className="relative z-10">
          {isWin ? (
            <>
              <div className="w-24 h-24 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-6 neon-glow">
                <Trophy className="w-12 h-12 text-yellow-500 animate-bounce" />
              </div>
              <h2 className="text-5xl font-black mb-2 text-white italic uppercase tracking-tighter">SUCCESS!</h2>
              <p className="text-muted-foreground font-bold tracking-[0.4em] mb-1 text-[10px] uppercase">Stage {level} Cleared</p>
              <p className="text-primary font-black text-2xl mb-8 tracking-widest">{score.toLocaleString()}</p>
              
              <div className="flex flex-col gap-4">
                <Button onClick={onAction} className="w-full py-10 text-2xl font-black rounded-3xl bg-primary hover:bg-primary/90 uppercase tracking-[0.2em] shadow-[0_8px_25px_rgba(255,100,0,0.4)] transition-all active:scale-95">
                  Next <ChevronRight className="ml-2 w-8 h-8" />
                </Button>
                <Button variant="ghost" onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: 'PopQuest 3D Master',
                      text: `I just cleared Stage ${level} with ${score} points! Can you beat me?`,
                      url: window.location.href
                    }).catch(console.error);
                  } else {
                    navigator.clipboard.writeText(`I just cleared Stage ${level} in PopQuest 3D with ${score} points!`);
                    alert('Score copied to clipboard!');
                  }
                }} className="text-white/40 hover:text-white gap-2 font-black uppercase text-[10px] tracking-widest">
                  <Share2 className="w-4 h-4" /> Share Achievement
                </Button>
              </div>
            </>
          ) : isLoss ? (
            <>
              <div className="w-24 h-24 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                <RotateCcw className="w-12 h-12 text-red-500 animate-spin-slow" />
              </div>
              <h2 className="text-5xl font-black mb-2 text-white italic uppercase tracking-tighter">FAILED</h2>
              <p className="text-muted-foreground font-bold tracking-[0.4em] mb-10 text-[10px] uppercase">Final: {score}</p>
              <Button onClick={onAction} className="w-full py-10 text-2xl font-black rounded-3xl bg-red-600 hover:bg-red-500 uppercase tracking-[0.2em] shadow-[0_8px_25px_rgba(220,0,0,0.3)]">
                Restart
              </Button>
              {onWatchAd && (
                <Button 
                  onClick={onWatchAd} 
                  variant="outline"
                  className="w-full mt-4 py-8 border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10 rounded-2xl font-black uppercase tracking-widest flex gap-2"
                >
                  <Play className="w-4 h-4 fill-current" /> Watch Ad for Revive + 50 Coins
                </Button>
              )}
            </>
          ) : (
            <>
              <div className="mb-10 group cursor-default">
                 <div className="text-7xl font-black text-primary tracking-tighter italic drop-shadow-[0_0_25px_rgba(255,100,0,0.6)] group-hover:scale-105 transition-transform duration-500">POPQUEST</div>
                 <p className="text-muted-foreground font-black tracking-[0.5em] mt-3 opacity-60 uppercase text-[10px]">Ultra HD 3D Edition</p>
              </div>
              <Button onClick={onAction} className="w-full py-12 text-4xl font-black rounded-3xl bg-primary hover:bg-primary/90 uppercase tracking-[0.2em] shadow-[0_10px_30px_rgba(255,100,0,0.5)] transition-all active:scale-95">
                <Play className="w-10 h-10 mr-4 fill-current" />
                {score > 0 ? 'Resume' : 'Start'}
              </Button>
              <p className="mt-8 text-[8px] text-white/20 uppercase tracking-[0.3em] font-black italic">By Antigravity Games</p>
            </>
          )}
        </div>
      </Card>
    </div>
  );
};
