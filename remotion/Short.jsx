import React from 'react';
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

const C = { ground: '#0b1530', ink: '#ffffff', accent: '#7aa2ff', blue: '#2753ff', font: 'Inter, "Helvetica Neue", Helvetica, Arial, sans-serif' };
// Same rule as the website's HyperFrames template: long titles, or a long single word such as a web address, get smaller type.
const titleSize = (t) => { const word = Math.max(...t.split(/\s+/).map((w) => w.length)); return word > 16 || t.length > 60 ? 56 : word > 12 || t.length > 38 ? 70 : 92; };
const MOVES = [[1.0, 1.14, 0, 0], [1.12, 1.0, -40, 40], [1.0, 1.12, 40, -40], [1.14, 1.02, 0, 0], [1.0, 1.1, -30, 0]];

const Scene = ({ scene, index, frames, last }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fade = Math.round(0.35 * fps);
  const opacity = interpolate(f, [0, fade, frames - fade, frames], [0, 1, 1, last ? 1 : 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const [s0, s1, x0, x1] = MOVES[index % MOVES.length];
  const scale = interpolate(f, [0, frames], [s0, s1]);
  const x = interpolate(f, [0, frames], [x0, x1]);
  const rise = (delay) => spring({ frame: f - Math.round(delay * fps), fps, config: { damping: 200 } });
  const t1 = rise(0.15), t2 = rise(0.45);
  const plain = !scene.photo;
  return (
    <AbsoluteFill style={{ opacity, overflow: 'hidden', background: plain ? `radial-gradient(120% 80% at 50% 30%, #1d3a9e 0%, ${C.ground} 70%)` : C.ground }}>
      {scene.photo ? <Img src={staticFile(scene.photo)} style={{ position: 'absolute', inset: -60, width: 'calc(100% + 120px)', height: 'calc(100% + 120px)', objectFit: 'cover', transform: `translateX(${x}px) scale(${scale})` }} /> : null}
      {plain ? null : <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(11,21,48,.55) 0%, rgba(11,21,48,0) 22%, rgba(11,21,48,0) 42%, rgba(11,21,48,.88) 78%, rgba(11,21,48,.96) 100%)' }} />}
      <div style={plain ? { position: 'absolute', left: 84, right: 84, top: '50%', transform: 'translateY(-50%)', textAlign: 'center' } : { position: 'absolute', left: 84, right: 84, bottom: 300 }}>
        {scene.title ? <h2 style={{ margin: 0, fontSize: titleSize(scene.title), overflowWrap: 'anywhere', lineHeight: 1.02, fontWeight: 800, letterSpacing: '-0.035em', color: C.ink, opacity: t1, transform: `translateY(${(1 - t1) * 48}px)`, textWrap: 'balance' }}>{scene.title}</h2> : null}
        {scene.text ? <p style={{ margin: '30px 0 0', fontSize: 44, lineHeight: 1.3, fontWeight: 500, color: plain ? C.accent : 'rgba(255,255,255,.9)', overflowWrap: 'anywhere', opacity: t2, transform: `translateY(${(1 - t2) * 32}px)` }}>{scene.text}</p> : null}
      </div>
    </AbsoluteFill>
  );
};

export const Short = ({ brand, music, scenes }) => {
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.ground, fontFamily: C.font, color: C.ink }}>
      {scenes.map((s, i) => {
        const frames = Math.round(Number(s.sec || 4) * fps);
        const el = <Sequence key={i} from={from} durationInFrames={frames}><Scene scene={s} index={i} frames={frames} last={i === scenes.length - 1} /></Sequence>;
        from += frames;
        return el;
      })}
      <div style={{ position: 'absolute', top: 96, left: 84, right: 84, fontSize: 34, fontWeight: 700, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 16 }}>
        <i style={{ width: 14, height: 14, borderRadius: '50%', background: C.blue, boxShadow: '0 0 0 6px rgba(39,83,255,.28)' }} />{brand}
      </div>
      <div style={{ position: 'absolute', left: 84, right: 84, bottom: 170, height: 6, borderRadius: 3, background: 'rgba(255,255,255,.18)', overflow: 'hidden' }}>
        <b style={{ display: 'block', height: '100%', width: '100%', background: C.accent, transformOrigin: '0 50%', transform: `scaleX(${f / durationInFrames})` }} />
      </div>
      {music ? <Audio src={staticFile(music)} volume={(fr) => 0.45 * Math.min(1, fr / (0.6 * fps), (durationInFrames - fr) / (1.2 * fps))} /> : null}
    </AbsoluteFill>
  );
};
