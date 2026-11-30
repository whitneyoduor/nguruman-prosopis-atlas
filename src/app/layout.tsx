import type { Metadata } from 'next';
import { Inter, Source_Serif_4, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const sansFont = Inter({ subsets: ['latin'], variable: '--font-sans' });
const serifFont = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif' });
const monoFont = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'Nguruman Prosopis Observatory | Kajiado West Rangeland Monitoring Program',
  description:
    'Multi-sensor geospatial observatory tracking Prosopis juliflora distribution (10 m Stage-C ensemble) and 2000–2025 rangeland dynamics in Nguruman and Kajiado West, Kenya.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sansFont.variable} ${serifFont.variable} ${monoFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
