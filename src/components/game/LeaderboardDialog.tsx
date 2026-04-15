import React, { useEffect, useState } from 'react';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trophy, Medal, Loader2 } from 'lucide-react';
import { getTopScores, LeaderboardEntry } from '@/lib/leaderboard';

interface LeaderboardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const LeaderboardDialog = ({ open, onOpenChange }: LeaderboardDialogProps) => {
  const [scores, setScores] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (open) {
      setLoading(true);
      getTopScores(10).then(data => {
        setScores(data);
        setLoading(false);
      });
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-neutral-900 border-white/10 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="text-3xl font-black uppercase italic text-center flex items-center justify-center gap-3">
            <Trophy className="text-yellow-500 w-8 h-8" />
            Hall of Fame
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-2 py-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-4">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="font-bold text-muted-foreground animate-pulse">Fetching global legends...</p>
            </div>
          ) : scores.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground italic">
              No scores yet. Be the first to claim the throne!
            </div>
          ) : (
            scores.map((entry, i) => (
              <div key={i} className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-8 flex justify-center">
                    {i === 0 ? <Medal className="text-yellow-500 w-6 h-6" /> : 
                     i === 1 ? <Medal className="text-gray-300 w-6 h-6" /> : 
                     i === 2 ? <Medal className="text-orange-500 w-6 h-6" /> : 
                     <span className="text-lg font-black text-white/30">{i + 1}</span>}
                  </div>
                  <div>
                    <p className="font-black text-lg">{entry.name || 'Anonymous'}</p>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">Stage {entry.level}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xl font-black text-primary">{entry.score.toLocaleString()}</p>
                  <p className="text-[8px] text-white/20 uppercase font-black uppercase">Coins Earned</p>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
