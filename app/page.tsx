"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";

// ===============================================
// リスニング10番勝負｜App Router / Tailwind UI 改良版（第1回ボタン表示修正）
// 置き場所: 10ban/public/audio/リスニング10番勝負Part{1..5}/{part}-{1..10}.mp3
// ===============================================

const PART_COUNT = 5;
const TRACKS_PER_PART = 10;

function buildSrc(part: number, track: number) {
  return `/audio/リスニング10番勝負Part${part}/${part}-${track}.mp3`;
}

// 共通のボタンスタイル
function Btn(
  props: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "solid" | "outline" | "ghost" }
) {
  const { className = "", variant = "outline", ...rest } = props;
  const base =
    "px-3 py-2 rounded-2xl text-sm transition shadow-[0_1px_0_rgba(0,0,0,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-300";
  const style =
    variant === "solid"
      ? "bg-indigo-600 text-white hover:bg-indigo-500"
      : variant === "ghost"
      ? "hover:bg-neutral-100"
      : "bg-white border border-neutral-300 hover:bg-neutral-50";
  return <button className={`${base} ${style} ${className}`} {...rest} />;
}

export default function ListeningApp() {
  const [screen, setScreen] = useState<"top" | "player">("top");
  const [part, setPart] = useState(1);
  const [track, setTrack] = useState(1);
  const [rate, setRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const src = useMemo(() => buildSrc(part, track), [part, track]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    if (!audioRef.current) return;
    setIsPlaying(false);
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
  }, [src]);

  const onPlayPause = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) {
      await a.play().catch(() => {});
      setIsPlaying(true);
    } else {
      a.pause();
      setIsPlaying(false);
    }
  };

  const seek = (delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    const dur = a.duration || Infinity;
    a.currentTime = Math.max(0, Math.min(dur, a.currentTime + delta));
  };

  const restart = () => {
    if (audioRef.current) audioRef.current.currentTime = 0;
  };

  const gotoNext = () => {
    let np = part, nt = track + 1;
    if (nt > TRACKS_PER_PART) { np = part + 1; nt = 1; }
    if (np > PART_COUNT) { np = 1; nt = 1; }
    setPart(np); setTrack(nt); setScreen("player");
  };

  return (
    <main className="min-h-dvh bg-gradient-to-b from-neutral-50 to-white text-neutral-900 px-4 sm:px-6 lg:px-8 py-6">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <header className="mb-6 sm:mb-8">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600/90 text-white grid place-items-center font-bold shadow">L</div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">リスニング10番勝負</h1>
          </div>
          <p className="mt-2 text-sm text-neutral-600">Part と「第何回」を選んで再生。3秒スキップ・速度調整に対応。</p>
        </header>

        {screen === "top" ? (
          <TopScreen
            part={part}
            track={track}
            onSelect={(p, t) => { setPart(p); setTrack(t); setScreen("player"); }}
          />
        ) : (
          <PlayerScreen
            part={part}
            track={track}
            src={src}
            rate={rate}
            setRate={setRate}
            isPlaying={isPlaying}
            onPlayPause={onPlayPause}
            onSeek={seek}
            onRestart={restart}
            onNext={gotoNext}
            onTop={() => setScreen("top")}
            audioRef={audioRef}
          />
        )}
      </div>
    </main>
  );
}

function TopScreen({ part, track, onSelect }: { part: number; track: number; onSelect: (p: number, t: number) => void; }) {
  return (
    <div className="space-y-4">
      {/* ガイダンスカード */}
      <div className="rounded-2xl bg-white/90 backdrop-blur shadow p-4">
        <p className="text-sm text-neutral-600">再生する音源を選んでください（Part → 第何回）。</p>
      </div>

      {/* Part グリッド */}
      <div className="space-y-4">
        {Array.from({ length: PART_COUNT }, (_, i) => i + 1).map((p) => (
          <section key={p} className="rounded-2xl bg-white shadow p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Part {p}</h2>
              <span className="text-xs text-neutral-500">10問</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {Array.from({ length: TRACKS_PER_PART }, (_, j) => j + 1).map((t) => {
                const isSelected = part === p && track === t;
                return (
                  <Btn
                    key={t}
                    variant={isSelected ? "solid" : "outline"}
                    onClick={() => onSelect(p, t)}
                  >
                    第{t}回
                  </Btn>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function PlayerScreen({ part, track, src, rate, setRate, isPlaying, onPlayPause, onSeek, onRestart, onNext, onTop, audioRef }: { part: number; track: number; src: string; rate: number; setRate: React.Dispatch<React.SetStateAction<number>>; isPlaying: boolean; onPlayPause: () => void; onSeek: (d: number) => void; onRestart: () => void; onNext: () => void; onTop: () => void; audioRef: React.RefObject<HTMLAudioElement | null>; }) {
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const onTimeUpdate = () => {
    const a = audioRef.current;
    if (!a || !a.duration) return;
    setProgress((a.currentTime / a.duration) * 100);
  };
  const onLoaded = () => {
    const a = audioRef.current; if (!a) return; setDuration(a.duration || 0); setProgress(0);
  };

  return (
    <div className="space-y-4">
      {/* ナビ */}
      <div className="flex items-center justify-between">
        <Btn onClick={onTop}>
          <span className="mr-1">🏠</span>トップへ
        </Btn>
        <div className="text-sm text-neutral-600">Part {part} ／ 第{track}回</div>
        <Btn onClick={onNext}>次の問題へ →</Btn>
      </div>

      {/* プレーヤーカード */}
      <div className="rounded-2xl bg-white shadow p-5">
        <audio ref={audioRef} src={src} onTimeUpdate={onTimeUpdate} onLoadedMetadata={onLoaded} className="w-full" />

        {/* プログレスバー */}
        <div className="mt-4 h-3 w-full rounded-full bg-neutral-200 overflow-hidden">
          <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
        </div>

        {/* コントロール */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Btn onClick={() => onSeek(-3)}>3秒前</Btn>
          <Btn onClick={onPlayPause} variant="solid" className="min-w-28">
            {isPlaying ? "一時停止" : "再生"}
          </Btn>
          <Btn onClick={() => onSeek(3)}>3秒後</Btn>
          <Btn onClick={onRestart}>音声最初へ</Btn>
        </div>

        {/* 速度 */}
        <div className="mt-6">
          <div className="text-center text-sm mb-2">{rate.toFixed(1)}倍</div>
          <div className="flex items-center gap-3">
            <Btn onClick={() => setRate((r) => Math.max(0.5, +(r - 0.1).toFixed(1)))}>遅</Btn>
            <input
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={rate}
              onChange={(e) => setRate(parseFloat(e.target.value))}
              className="flex-1 accent-black"
            />
            <Btn onClick={() => setRate((r) => Math.min(1.5, +(r + 0.1).toFixed(1)))}>速</Btn>
          </div>
        </div>

        {/* 補助表示 */}
        <div className="mt-4 text-xs text-neutral-500">
          <span>長さ: {duration ? formatTime(duration) : "--:--"}</span>
        </div>
      </div>

      <div className="text-xs text-neutral-500">音源パス: <code className="bg-neutral-100 px-1 py-0.5 rounded">{src}</code></div>
    </div>
  );
}

function formatTime(sec: number) {
  if (!sec || !isFinite(sec)) return "--:--";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
