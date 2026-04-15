import React from 'react';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Sparkles, Zap, Bomb, Coins } from 'lucide-react';

interface StoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coins: number;
  onBuy: (type: 'fireball' | 'bomb' | 'rainbow', price: number) => void;
}

export const StoreDialog = ({
  open,
  onOpenChange,
  coins,
  onBuy
}: StoreDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-neutral-900 border-white/10 text-white max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black uppercase italic text-center">Power-up Store</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <StoreItem 
            title="Rainbow Ball" 
            desc="Matches any color" 
            icon={<Sparkles className="text-cyan-400" />} 
            price={300} 
            onBuy={() => onBuy('rainbow', 300)} 
          />
          <StoreItem 
            title="Fireball" 
            desc="Clears a large path" 
            icon={<Zap className="text-orange-400" />} 
            price={200} 
            onBuy={() => onBuy('fireball', 200)} 
          />
          <StoreItem 
            title="Mega Bomb" 
            desc="Explosive blast" 
            icon={<Bomb className="text-red-500" />} 
            price={150} 
            onBuy={() => onBuy('bomb', 150)} 
          />
          <p className="text-center text-[10px] text-muted-foreground italic">Current Balance: {coins} Coins</p>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const StoreItem = ({ title, desc, icon, price, onBuy }: any) => (
  <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 transition-colors hover:bg-white/10">
    <div className="flex items-center gap-3">
      {icon}
      <div>
        <p className="font-bold">{title}</p>
        <p className="text-[10px] text-muted-foreground">{desc}</p>
      </div>
    </div>
    <Button onClick={onBuy} size="sm" className="gap-1.5 rounded-xl font-black">
      {price} <Coins className="w-3 h-3 fill-current" />
    </Button>
  </div>
);
