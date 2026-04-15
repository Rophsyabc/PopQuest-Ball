"use client"

import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { 
  PerspectiveCamera, 
  OrbitControls, 
  Float, 
  MeshDistortMaterial, 
  Sphere,
  Environment,
  ContactShadows,
} from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Bubble, BUBBLE_COLOR_MAP, NEON_EMISSIVE_MAP } from '@/lib/types';

interface ThreeSceneProps {
  bubbles: Bubble[];
  projectiles: any[];
  onBubbleClick: (b: Bubble) => void;
}

const Bubble3D = ({ bubble }: { bubble: Bubble }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  
  const color = BUBBLE_COLOR_MAP[bubble.type as any] || '#FFFFFF';
  const emissive = NEON_EMISSIVE_MAP[bubble.type as any] || '#000000';

  return (
    <group position={[bubble.x - 200, -(bubble.y - 300), 0]}>
      <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
        <Sphere args={[20, 16, 12]} ref={meshRef}>
          <meshStandardMaterial 
            color={color}
            emissive={emissive}
            emissiveIntensity={1}
            roughness={0.2}
            metalness={0.7}
          />
        </Sphere>
      </Float>
    </group>
  );
};

export const ThreeScene = ({ bubbles, projectiles }: ThreeSceneProps) => {
  return (
    <div className="absolute inset-0 w-full h-full z-0">
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0, 500], fov: 50 }}>
        <color attach="background" args={['#050505']} />
        <ambientLight intensity={0.5} />
        <pointLight position={[100, 100, 100]} intensity={1} castShadow />
        <spotLight position={[-100, 200, 100]} angle={0.15} penumbra={1} intensity={1} />
        
        <group>
          {bubbles.map(b => (
            <Bubble3D key={b.id} bubble={b} />
          ))}
          {projectiles.map(p => (
            <group key={p.id} position={[p.x - 200, -(p.y - 300), 0]}>
               <Sphere args={[20, 12, 8]}>
                  <meshStandardMaterial color={BUBBLE_COLOR_MAP[p.type as any] || '#FFF'} emissive={BUBBLE_COLOR_MAP[p.type as any] || '#FFF'} emissiveIntensity={0.5} />
               </Sphere>
            </group>
          ))}
        </group>

        <Environment preset="night" />
        <ContactShadows position={[0, -400, 0]} opacity={0.4} scale={20} blur={24} far={10} />

        <EffectComposer>
          <Bloom 
            intensity={1.5} 
            luminanceThreshold={0.1} 
            luminanceSmoothing={0.9} 
            mipmapBlur 
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
