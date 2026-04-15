import React from 'react';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Volume2, VolumeX, Eye, Trash2, Moon, Sun } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  soundEnabled: boolean;
  setSoundEnabled: (v: boolean) => void;
  colorblindMode: boolean;
  setColorblindMode: (v: boolean) => void;
  zenMode: boolean;
  setZenMode: (v: boolean) => void;
  show3D: boolean;
  setShow3D: (v: boolean) => void;
  onResetHighScore: () => void;
}

export const SettingsDialog = ({
  open,
  onOpenChange,
  soundEnabled,
  setSoundEnabled,
  colorblindMode,
  setColorblindMode,
  zenMode,
  setZenMode,
  show3D,
  setShow3D,
  onResetHighScore
}: SettingsDialogProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
            <Button variant={colorblindMode ? "default" : "outline"} onClick={() => setColorblindMode(!colorblindMode)}>
              {colorblindMode ? "ON" : "OFF"}
            </Button>
          </div>

          <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-primary/20">
            <div className="flex items-center gap-3">
              {zenMode ? <Moon className="text-primary" /> : <Sun className="text-yellow-500" />}
              <div>
                <span className="font-bold block">Zen Mode</span>
                <span className="text-[10px] text-muted-foreground uppercase">No Game Over</span>
              </div>
            </div>
            <Button variant={zenMode ? "default" : "outline"} onClick={() => {
                setZenMode(!zenMode);
                toast({ title: zenMode ? "Zen Mode Off" : "Zen Mode On", description: zenMode ? "Classic rules applied." : "Infinite practice enabled." });
            }}>
              {zenMode ? "ON" : "OFF"}
            </Button>
          </div>

          <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
            <div className="flex items-center gap-3">
              <span className="font-bold">3D Rendering</span>
            </div>
            <Button variant={show3D ? "default" : "outline"} onClick={() => setShow3D(!show3D)}>
              {show3D ? "ON" : "OFF"}
            </Button>
          </div>

          <Button variant="destructive" className="w-full py-6 rounded-2xl font-bold gap-2" onClick={onResetHighScore}>
            <Trash2 className="w-4 h-4" /> Reset Progress
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
