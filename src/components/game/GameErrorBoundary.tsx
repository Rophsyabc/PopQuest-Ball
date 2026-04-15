"use client"

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class GameErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught game error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-6">
            <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            <div>
              <h2 className="text-3xl font-black text-white italic uppercase tracking-tighter">Engine Failure</h2>
              <p className="text-muted-foreground mt-2 text-sm">
                A rendering error occurred. This is often due to WebGL issues or driver incompatibility.
              </p>
            </div>
            <Button 
              onClick={() => window.location.reload()} 
              className="w-full py-8 text-xl font-black rounded-2xl bg-primary hover:bg-primary/90 uppercase tracking-widest flex gap-3"
            >
              <RotateCcw className="w-6 h-6" /> Reboot System
            </Button>
            <details className="text-[10px] text-white/20 text-left mt-10">
                <summary className="cursor-pointer">Error Details</summary>
                <pre className="p-4 bg-white/5 mt-2 rounded overflow-x-auto">
                    {this.state.error?.message}
                </pre>
            </details>
          </div>
        </div>
      );
    }

    return this.children;
  }
}
