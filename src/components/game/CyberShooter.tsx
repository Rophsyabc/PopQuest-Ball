import React from 'react';

interface CyberShooterProps {
  angle: number;
  currentBubble: any;
  nextBubble: any;
  renderBubbleGroup: (type: any, radius: number) => React.ReactNode;
}

export const CyberShooter = ({ angle, currentBubble, nextBubble, renderBubbleGroup }: CyberShooterProps) => {
  return (
    <g transform={`rotate(${(angle * 180) / Math.PI + 90})`}>
      {/* Cannon Base / Body */}
      <defs>
        <linearGradient id="cannon-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#222" />
          <stop offset="50%" stopColor="#444" />
          <stop offset="100%" stopColor="#222" />
        </linearGradient>
      </defs>
      
      {/* Barrel */}
      <rect x="-15" y="-60" width="30" height="60" rx="4" fill="url(#cannon-grad)" stroke="#555" strokeWidth="1" />
      <rect x="-18" y="-65" width="36" height="10" rx="2" fill="#333" stroke="#var(--primary)" strokeWidth="1" strokeOpacity="0.5" />
      
      {/* Energy Glow Lines */}
      <line x1="-10" y1="-50" x2="-10" y2="-10" stroke="#var(--primary)" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="4 2" />
      <line x1="10" y1="-50" x2="10" y2="-10" stroke="#var(--primary)" strokeWidth="1" strokeOpacity="0.3" strokeDasharray="4 2" />

      {/* Loaded Bubble */}
      <g transform="translate(0, -30)">
        {renderBubbleGroup(currentBubble, 22)}
      </g>
      
      {/* Aiming Sight */}
      <line x1="0" y1="-70" x2="0" y2="-100" stroke="white" strokeWidth="1" strokeOpacity="0.2" strokeDasharray="2 2" />
    </g>
  );
};

export const NextBubblePreview = ({ nextBubble, renderBubbleGroup }: any) => (
  <g transform="translate(80, 20)">
    <circle r="30" fill="rgba(255,255,255,0.05)" stroke="white" strokeOpacity="0.1" />
    <g transform="scale(0.7)">
      {renderBubbleGroup(nextBubble, 20)}
    </g>
    <text y="35" textAnchor="middle" fill="white" fillOpacity="0.3" fontSize="8" fontWeight="bold" className="uppercase tracking-widest">Next</text>
  </g>
);
