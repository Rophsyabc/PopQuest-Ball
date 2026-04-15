import React, { useRef, useEffect } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
}

export const ParticleCanvas = ({ particles, onComplete }: { particles: { x: number, y: number, color: string }[], onComplete: () => void }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const internalParticles = useRef<Particle[]>([]);

  useEffect(() => {
    if (particles.length > 0) {
      particles.forEach(p => {
        for (let i = 0; i < 8; i++) {
          internalParticles.current.push({
            x: p.x,
            y: p.y,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            size: Math.random() * 4 + 2,
            color: p.color,
            alpha: 1,
            life: 1
          });
        }
      });
    }
  }, [particles]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      internalParticles.current.forEach((p, i) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2; // Gravity
        p.life -= 0.02;
        p.alpha = Math.max(0, p.life);
        
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        
        if (p.life <= 0) {
          internalParticles.current.splice(i, 1);
        }
      });

      if (internalParticles.current.length > 0) {
        animationId = requestAnimationFrame(render);
      } else {
        onComplete();
      }
    };

    animationId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationId);
  }, [onComplete]);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-30" width={1200} height={1800} style={{ width: '100%', height: '100%' }} />;
};
