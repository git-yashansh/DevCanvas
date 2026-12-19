import { useRef, useEffect } from 'react';

import { observeVisibility } from '@/lib/observe-visibility';

const defaultColors = ['#2b4539', '#61dca3', '#61b3dc'];
const charWidth = 10;
const charHeight = 20;

interface Color {
  r: number;
  g: number;
  b: number;
  css: string;
}

interface Letter {
  char: string;
  color: Color;
  target: Color;
  progress: number;
}

interface LetterGlitchProps {
  glitchColors?: string[];
  className?: string;
  glitchSpeed?: number;
  centerVignette?: boolean;
  outerVignette?: boolean;
  smooth?: boolean;
  characters?: string;
}

const parseColor = (colorStr: string): Color => {
  if (colorStr.startsWith('rgb')) {
    const match = colorStr.match(/\d+/g);
    if (match) {
      return {
        css: colorStr,
        r: parseInt(match[0], 10),
        g: parseInt(match[1], 10),
        b: parseInt(match[2], 10)
      };
    }
  }
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  const cleanHex = colorStr.replace(shorthandRegex, (_, r, g, b) => r + r + g + g + b + b);
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(cleanHex);
  return result
    ? {
        css: colorStr,
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      }
    : { css: colorStr, r: 0, g: 0, b: 0 };
};

function interpolateColor(start: Color, end: Color, factor: number): Color {
  const r = Math.round(start.r + (end.r - start.r) * factor);
  const g = Math.round(start.g + (end.g - start.g) * factor);
  const b = Math.round(start.b + (end.b - start.b) * factor);
  if (r === end.r && g === end.g && b === end.b) return end;
  if (r === start.r && g === start.g && b === start.b) return start;
  return { r, g, b, css: "rgb(" + r + ", " + g + ", " + b + ")" };
}

export default function LetterGlitch({
  glitchColors = defaultColors,
  className = '',
  glitchSpeed = 50,
  centerVignette = false,
  outerVignette = true,
  smooth = true,
  characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ!@#$&*()-_+=/[]{};:<>.,0123456789'
}: LetterGlitchProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !parent || !ctx) return;

    const symbols = Array.from(characters);
    const randomChar = () => symbols[Math.floor(Math.random() * symbols.length)];
    const palette = (glitchColors.length ? glitchColors : defaultColors).map(parseColor);
    const randomColor = () => palette[Math.floor(Math.random() * palette.length)];
    const letters: Letter[] = [];
    const dirty = new Set<number>();
    let columns = 0;
    let frame = 0;
    let lastGlitch = 0;

    function draw(context: CanvasRenderingContext2D, index: number, clear: boolean) {
      const x = (index % columns) * charWidth;
      const y = Math.floor(index / columns) * charHeight;
      const letter = letters[index];
      if (clear) context.clearRect(x, y, charWidth, charHeight);
      context.fillStyle = letter.color.css;
      context.fillText(letter.char, x, y);
    }

    const resizeObserver = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '16px monospace';
      ctx.textBaseline = 'top';
      columns = Math.ceil(width / charWidth);
      const count = columns * Math.ceil(height / charHeight);
      dirty.clear();
      letters.length = 0;
      for (let i = 0; i < count; i++) {
        const color = randomColor();
        letters.push({ char: randomChar(), color, target: color, progress: 1 });
        draw(ctx, i, false);
      }
    });
    resizeObserver.observe(parent);

    const animate = (now: number) => {
      if (letters.length && now - lastGlitch >= glitchSpeed) {
        const updates = Math.max(1, Math.floor(letters.length * 0.05));
        for (let i = 0; i < updates; i++) {
          const index = Math.floor(Math.random() * letters.length);
          const letter = letters[index];
          letter.char = randomChar();
          letter.target = randomColor();
          letter.progress = smooth && letter.color !== letter.target ? 0 : 1;
          dirty.add(index);
        }
        lastGlitch = now;
      }

      // The canvas retains its pixels. Only repaint changed or fading glyphs.
      for (const index of dirty) {
        const letter = letters[index];
        letter.progress = Math.min(1, letter.progress + 0.05);
        letter.color = letter.progress < 1
          ? interpolateColor(letter.color, letter.target, letter.progress)
          : letter.target;
        if (letter.color === letter.target) dirty.delete(index);
        draw(ctx, index, true);
      }
      frame = requestAnimationFrame(animate);
    };

    const stopObserving = observeVisibility(parent, visible => {
      if (visible) frame = requestAnimationFrame(animate);
      else cancelAnimationFrame(frame);
    });
    return () => {
      stopObserving();
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
    };
  }, [characters, glitchColors, glitchSpeed, smooth]);

  const containerStyle: React.CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
    overflow: 'hidden'
  };

  const canvasStyle: React.CSSProperties = {
    display: 'block',
    width: '100%',
    height: '100%'
  };

  const outerVignetteStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    background: 'radial-gradient(circle, rgba(0,0,0,0) 60%, rgba(0,0,0,1) 100%)'
  };

  const centerVignetteStyle: React.CSSProperties = {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    background: 'radial-gradient(circle, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0) 60%)'
  };

  return (
    <div style={containerStyle} className={className}>
      <canvas ref={canvasRef} style={canvasStyle} />
      {outerVignette && <div style={outerVignetteStyle}></div>}
      {centerVignette && <div style={centerVignetteStyle}></div>}
    </div>
  );
}
