import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { HERO_VIDEO, prefersReducedMotion } from './heroMedia';

const NAV = [
  { to: '/drive', label: 'My Drive' },
  { to: '/recent', label: 'Recent' },
  { to: '/starred', label: 'Starred' },
  { to: '/device', label: 'Device' },
];

/** Public landing page: editorial cinematic hero over a full-bleed video. */
export default function Landing() {
  const { user } = useAuth();
  const [reduced] = useState(prefersReducedMotion);
  const cta = user ? { to: '/drive', label: 'Open my drive' } : { to: '/login', label: 'Log in' };

  return (
    <div className="relative min-h-screen overflow-hidden bg-night">
      <video className="absolute inset-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay={!reduced} muted loop playsInline preload="auto" aria-hidden="true" />
      {/* The footage is bright, so a soft light veil (not a dark one) keeps navy text legible. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 46%, rgba(255,255,255,.62), rgba(255,255,255,.18) 70%, rgba(255,255,255,0) 100%), linear-gradient(to bottom, rgba(255,255,255,.45), rgba(255,255,255,0) 22%)',
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="mx-auto grid w-full max-w-[1280px] grid-cols-2 items-center px-8 py-6 md:grid-cols-3">
          <Link to="/" className="font-display text-[30px] leading-none tracking-[-0.6px] text-ink">
            ESP32 Drive<sup className="ml-0.5 align-super text-[13px]">®</sup>
          </Link>
          <nav className="hidden items-center justify-center gap-10 md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="text-[14px] font-medium text-ink transition-opacity hover:opacity-60">{n.label}</Link>
            ))}
          </nav>
          <div className="flex justify-end">
            <Link to={cta.to} className="pill-hover rounded-full bg-black px-6 py-2.5 text-[14px] font-medium text-white">{cta.label}</Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
          <h1 className="hero-title fade-rise font-display text-[48px] text-ink md:text-[80px]">
            Your own cloud,
            <br />
            <em>kept on a card</em> you can hold.
          </h1>
          <p className="fade-rise delay-200 mt-7 max-w-[670px] text-[18px] leading-[1.625] text-muted">
            ESP32 FTP Drive keeps every file on a microSD card inside an ESP32-S3 on your own Wi-Fi.
            Upload, preview and download from any browser, with nothing stored in someone else's cloud.
          </p>
          <div className="fade-rise delay-400 mt-12">
            <Link to={cta.to} className="pill-hover inline-block rounded-full bg-black px-14 py-5 text-[16px] font-medium text-white">
              {user ? 'Open my drive' : 'Log in to your drive'}
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}
