// Bolhas de champanhe subindo ao fundo (puramente decorativo).
const BUBBLES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 3 + ((i * 7) % 6),
  duration: 12 + ((i * 5) % 14),
  delay: (i * 3) % 15,
}));

export function Bubbles() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="absolute bottom-[-20px] rounded-full bg-gold/40 animate-bubble"
          style={{
            left: `${b.left}%`,
            width: b.size,
            height: b.size,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
