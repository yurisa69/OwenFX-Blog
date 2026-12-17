'use client';

import { useState, useEffect, useRef } from 'react';
import ParticleBackground from '@/components/ParticleBackground';

const slides = [
  { title: '技术文章', desc: '软件推荐、使用教程与技术分享', tags: ['教程', '评测', '技巧'] },
  { title: '分类浏览', desc: '按分类快速找到你需要的工具', tags: ['工具', '开发', '多媒体'] },
];

const glowPalettes = [
  ['#818cf8', '#22d3ee', '#a78bfa'],
  ['#f472b6', '#60a5fa', '#c084fc'],
  ['#34d399', '#fbbf24', '#fb7185'],
];

type Glow = { x: number; y: number };

export default function Carousel() {
  const [idx, setIdx] = useState(0);
  const [glowRound, setGlowRound] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const [sectionSize, setSectionSize] = useState({ width: 0, height: 0 });
  const [glowPositions, setGlowPositions] = useState<Glow[]>([
    { x: 18, y: 28 },
    { x: 78, y: 34 },
    { x: 52, y: 82 },
  ]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const measure = () => setSectionSize({ width: section.clientWidth, height: section.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIdx(current => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    // Randomize the first visible arrangement after hydration, so every page refresh starts differently.
    setGlowRound(Math.floor(Math.random() * glowPalettes.length));
    setGlowPositions(
      Array.from({ length: 3 }, () => ({
        x: 8 + Math.random() * 84,
        y: 12 + Math.random() * 76,
      }))
    );

    const paletteTimer = window.setInterval(() => {
      setGlowRound(current => (current + 1) % glowPalettes.length);
    }, 6900);

    const positionTimer = window.setInterval(() => {
      setGlowPositions(
        Array.from({ length: 3 }, () => ({
          x: 8 + Math.random() * 84,
          y: 12 + Math.random() * 76,
        }))
      );
    }, 6000);

    return () => {
      window.clearInterval(paletteTimer);
      window.clearInterval(positionTimer);
    };
  }, []);

  const slide = slides[idx];
  const activePalette = glowPalettes[glowRound];

  return (
    <section
      aria-label="首页内容轮播"
      ref={sectionRef}
      className="home-feature relative isolate mb-8 overflow-hidden rounded-2xl border"
      style={{
        borderColor: 'var(--border-color)',
        background: 'var(--bg-glass)',
      }}
    >
      <ParticleBackground />
      {glowPositions.map((position, index) => (
        <div
          key={index}
          className="home-feature-glow"
          style={{
            ['--glow-color' as string]: activePalette[index],
            visibility: sectionSize.width ? 'visible' : 'hidden',
            transform: `translate(${(position.x / 100) * sectionSize.width}px, ${(position.y / 100) * sectionSize.height}px) translate(-50%, -50%) translateZ(0)`,
          }}
        />
      ))}
      <div className="relative z-10 flex min-h-[190px] flex-col justify-center px-6 py-8 sm:min-h-[220px] sm:px-10 sm:py-10">
        <div key={idx} className="home-feature-copy">
          <h2 className="mb-2 text-2xl font-bold tracking-tight sm:text-3xl">{slide.title}</h2>
          <p className="mb-5 max-w-xl text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>{slide.desc}</p>
          <div className="flex flex-wrap gap-2">
            {slide.tags.map(tag => (
              <span key={tag} className="rounded-full border px-3 py-1 text-xs"
                style={{ borderColor: 'var(--border-color)', background: 'rgba(129,140,248,0.07)', color: 'var(--text-secondary)' }}>
                {tag}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-7 flex items-center gap-2" aria-label="轮播分页">
          {slides.map((item, index) => (
            <button
              key={item.title}
              type="button"
              aria-label={`切换到第 ${index + 1} 张`}
              aria-current={index === idx ? 'true' : undefined}
              onClick={() => setIdx(index)}
              className="h-1.5 rounded-full transition-all duration-500"
              style={{
                width: index === idx ? 28 : 8,
                background: index === idx ? 'var(--accent)' : 'var(--text-tertiary)',
                opacity: index === idx ? 1 : 0.45,
              }}
            />
          ))}
        </div>
      </div>
      <style>{`
        .home-feature { box-shadow:0 12px 44px rgba(0,0,0,.12),inset 0 1px 0 rgba(255,255,255,.07); animation:home-breathe 6s ease-in-out infinite; transform:translateZ(0); backface-visibility:hidden; -webkit-backface-visibility:hidden; isolation:isolate; will-change:box-shadow; }
        @property --glow-color { syntax:'<color>'; inherits:false; initial-value:transparent; }
        .home-feature-glow { position:absolute; z-index:0; width:340px; height:290px; border-radius:999px; background:radial-gradient(closest-side, var(--glow-color) 0%, color-mix(in srgb, var(--glow-color) 62%, transparent) 38%, color-mix(in srgb, var(--glow-color) 28%, transparent) 62%, transparent 100%); pointer-events:none; opacity:.2; transform:translate(-50%,-50%) translateZ(0); backface-visibility:hidden; -webkit-backface-visibility:hidden; left:0; top:0; will-change:transform,opacity,scale; transition:transform 3.9s cubic-bezier(.2,.7,.2,1),--glow-color 1.8s ease; animation:home-glow-pulse 5.5s ease-in-out infinite; }
        .home-feature-copy { animation:home-copy-in .45s ease both; will-change:transform,opacity; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
        @keyframes home-breathe { 0%,100% { box-shadow:0 12px 44px rgba(0,0,0,.12),0 0 18px rgba(129,140,248,.07),inset 0 1px 0 rgba(255,255,255,.07); } 50% { box-shadow:0 16px 52px rgba(0,0,0,.16),0 0 34px rgba(129,140,248,.13),inset 0 1px 0 rgba(255,255,255,.12); } }
        @keyframes home-glow-pulse { 0%,100% { opacity:.12; scale:.88; } 50% { opacity:.28; scale:1.18; } }
        @keyframes home-copy-in { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
        @media (max-width: 640px) {
          .home-feature-glow { width:215px; height:180px; opacity:.15; transition:transform 6.9s ease-in-out,--glow-color 1.8s ease; }
        }
        
      `}</style>
    </section>
  );
}
