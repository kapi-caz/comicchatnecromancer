import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Comic Chat Necromancer',
  description: 'Transform your chat conversations into retro comic strips',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
