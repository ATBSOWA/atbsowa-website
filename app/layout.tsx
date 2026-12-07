import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ATBSOWA | Australian Tenpin Bowling Seniors Organisation of Western Australia',
  description:
    'Tenpin bowling tournaments for senior and junior members across Western Australia. The 2027 season calendar, venues, committee and state teams.',
  openGraph: {
    title: 'ATBSOWA',
    description: 'WA tenpin bowling tournaments for seniors and juniors. 2027 season.',
    type: 'website'
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
