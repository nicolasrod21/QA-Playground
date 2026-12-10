import type { Metadata } from 'next';
import { AppProvider } from '@/components/AppProvider';
import { Header } from '@/components/Header';
import './globals.css';

export const metadata: Metadata = {
  title: 'QA Shop — Playground de pruebas',
  description: 'Tienda online de práctica para pruebas de UI, API, SQL e integración.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <AppProvider>
          <Header />
          <main className="container" data-testid="main">{children}</main>
          <footer className="footer">QA Playground · proyecto de práctica · los datos se pueden reiniciar en cualquier momento</footer>
        </AppProvider>
      </body>
    </html>
  );
}
