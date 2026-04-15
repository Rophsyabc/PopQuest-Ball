import React from 'react';
import { Trophy, Coins, Settings, Volume2, VolumeX, Sparkles, Zap, Bomb, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GameState } from '@/lib/types';

interface GameHUDProps {
  gameState: GameState;
  onOpenSettings: () => void;
  onOpenStore: () => void;
}

export const GameHUD = ({ gameState, onOpenSettings, onOpenStore }: GameHUDProps) => {
  return (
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

      <Button 
        variant="ghost" 
        size="icon" 
        onClick={onOpenSettings} 
        className="rounded-full bg-white/5 hover:bg-white/10"
        aria-label="Open Game Settings"
      >
        <Settings className="w-5 h-5 text-white" />
      </Button>
    </div>
  );
};

export const PowerUpBar = ({ 
  powerups, 
  activePowerup, 
  onUsePowerup, 
  onOpenStore 
}: { 
  powerups: GameState['powerups'], 
  activePowerup: string | null, 
  onUsePowerup: (type: 'fireball' | 'bomb' | 'rainbow') => void,
  onOpenStore: () => void
}) => {
  return (
    <div className="absolute bottom-0 left-0 right-0 p-4 pb-8 flex justify-around items-center bg-black/80 backdrop-blur-3xl border-t border-white/5 z-20">
      <PowerBtn 
        type="rainbow" 
        count={powerups.rainbowCount} 
        active={activePowerup === 'rainbow'} 
        icon={<Sparkles className="w-6 h-6" />}
        colorClass="text-cyan-400"
        onClick={() => onUsePowerup('rainbow')}
      />
      <PowerBtn 
        type="fireball" 
        count={powerups.fireballCount} 
        active={activePowerup === 'fireball'} 
        icon={<Zap className="w-6 h-6" />}
        colorClass="text-orange-400"
        onClick={() => onUsePowerup('fireball')}
      />
      <PowerBtn 
        type="bomb" 
        count={powerups.bombCount} 
        active={activePowerup === 'bomb'} 
        icon={<Bomb className="w-6 h-6" />}
        colorClass="text-red-500"
        onClick={() => onUsePowerup('bomb')}
      />
      
      <div className="h-8 w-[1px] bg-white/10 mx-2" />

      <Button onClick={onOpenStore} className="flex flex-col gap-0 h-16 px-8 rounded-3xl bg-primary hover:bg-primary/90 shadow-[0_4px_15px_rgba(255,100,0,0.4)]">
        <ShoppingCart className="w-5 h-5 mb-0.5" />
        <span className="text-[10px] font-black uppercase tracking-widest">Store</span>
      </Button>
    </div>
  );
};

const PowerBtn = ({ type, count, active, icon, colorClass, onClick }: any) => (
  <Button 
    variant="ghost" 
    onClick={onClick}
    className={`flex flex-col gap-0.5 h-16 w-16 rounded-3xl bg-white/5 transition-all duration-300 ${active ? 'bg-white/20 scale-110 shadow-[0_0_15px_rgba(255,255,255,0.3)]' : ''}`}
  >
    <div className={count > 0 ? colorClass : "text-muted-foreground"}>{icon}</div>
    <span className="text-[10px] font-black">{count}</span>
  </Button>
);
