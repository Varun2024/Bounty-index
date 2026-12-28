// A sonar "ping" behind Fuzz: thin emerald rings expand and fade from the hound's centre, the dog
// scanning every indexed program for a scope match. It is the one deliberate motif tying the hero's
// motion to the product's job (R-19). Rendered inside the mascot's own box, so the rings stay centred
// on Fuzz at every breakpoint. CSS-only (no client JS, no dependency); coloured from the emerald theme
// token so it reads on both the dark and the light hero; animation drops under prefers-reduced-motion.
const RINGS = [0, 1, 2, 3, 4];

export function HeroSonar() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <style>{`
        @keyframes hero-sonar {
          0%   { transform: translate(-50%, -50%) scale(0.1);  opacity: 0; }
          14%  { opacity: 0.42; }
          100% { transform: translate(-50%, -50%) scale(1);    opacity: 0; }
        }
        .hero-sonar-ring {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 42rem;
          height: 42rem;
          border-radius: 9999px;
          border: 1px solid var(--color-emerald-400);
          opacity: 0;
          animation: hero-sonar 8s cubic-bezier(0.2, 0.6, 0.3, 1) infinite;
          will-change: transform, opacity;
        }
        @media (max-width: 1023px) {
          .hero-sonar-ring { width: 26rem; height: 26rem; }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-sonar-ring {
            animation: none;
            opacity: 0.07;
            transform: translate(-50%, -50%) scale(0.55);
          }
        }
      `}</style>
      {RINGS.map((i) => (
        <span key={i} className="hero-sonar-ring" style={{ animationDelay: `${i * 1.6}s` }} />
      ))}
    </div>
  );
}
