import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'When2Spin | Instant Group Scheduling & Tie-Breaker Wheel',
  description:
    'Hyper-accessible group scheduling app with zero friction, Grandma-friendly UI, weighted availability, auto-timezone detection, and instant Wheel of Names tie-breaker.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
