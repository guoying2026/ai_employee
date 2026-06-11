import type { Metadata } from 'next';
import './global.css';

export const metadata: Metadata = {
  title: 'AI Employee Platform',
  description: 'Production-ready AI Employee Platform for Manufacturing, Elderly Care, and Hospitality.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
