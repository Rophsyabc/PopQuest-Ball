import type {Metadata} from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PopQuest | Ultra 3D Neon Bubble Shooter',
  description: 'The ultimate bubble popping experience. High-fidelity 3D graphics, neon aesthetics, and addictive arcade gameplay.',
  keywords: ['bubble shooter', 'arcade game', '3d game', 'popquest', 'neon game', 'online game'],
  authors: [{ name: 'Antigravity' }],
  openGraph: {
    title: 'PopQuest | Ultra 3D Neon Bubble Shooter',
    description: 'Aim, shoot, and pop in stunning 3D.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PopQuest 3D',
    description: 'Experience the next-gen bubble shooter.',
  },
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full w-full bg-black">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased bg-background text-foreground overflow-hidden h-screen w-screen">
        {children}
      </body>
    </html>
  );
}
