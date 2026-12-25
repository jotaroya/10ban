"use client";
import React, { useState } from "react";
import { useAudioPlayer, type Player } from "./useAudioPlayer";

// ===============================================
// リスニング10番勝負｜App Router / Tailwind UI 改良版（第1回ボタン表示修正）
// 置き場所: 10ban/public/audio/リスニング10番勝負Part{1..5}/{part}-{1..10}.mp3
// ===============================================

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const PART_COUNT = 5;
const TRACKS_PER_PART = 10;

function buildSrc(part: number, track: number) {
  return `${BASE_PATH}/audio/リスニング10番勝負Part${part}/${part}-${track}.mp3`;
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
  const player = useAudioPlayer();

  const open = (p: number, t: number) => {
    player.load(buildSrc(p, t));
    setPart(p);
    setTrack(t);
    setScreen("player");
  };

  const gotoNext = () => {
    let np = part, nt = track + 1;
    if (nt > TRACKS_PER_PART) { np = part + 1; nt = 1; }
    if (np > PART_COUNT) { np = 1; nt = 1; }
    open(np, nt);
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

        <audio {...player.audioProps} />

        {screen === "top" ? (
          <TopScreen
            part={part}
            track={track}
            onSelect={open}
          />
        ) : (
          <PlayerScreen
            part={part}
            track={track}
            player={player}
            onNext={gotoNext}
            onTop={() => { player.stop(); setScreen("top"); }}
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

function PlayerScreen({ part, track, player, onNext, onTop }: { part: number; track: number; player: Player; onNext: () => void; onTop: () => void; }) {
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

      <PlayerCard player={player} skips={[3]} />
    </div>
  );
}

/** 再生カード。ボタンの文字は、実際に鳴っているかどうかに合わせる */
function PlayerCard({ player, title, skips }: { player: Player; title?: string; skips: number[] }) {
  const { status, slow, rate, setRate, time, duration, toggle, retry, seekTo, seekBy } = player;
  const label = status === "playing" ? "一時停止" : status === "loading" ? "読み込み中…" : "再生";
  return (
    <div className="rounded-2xl bg-white shadow p-5">
      {title && <div className="font-semibold">{title}</div>}

      <div className="mt-4 h-3 w-full rounded-full bg-neutral-200 overflow-hidden">
        <div className="h-full bg-emerald-500" style={{ width: `${duration ? (time / duration) * 100 : 0}%` }} />
      </div>
      <div className="mt-2 text-xs text-neutral-500">
        {formatTime(time)} ／ 長さ {duration ? formatTime(duration) : "--:--"}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn onClick={() => seekBy(-3)}>3秒前</Btn>
        <Btn onClick={status === "error" ? retry : toggle} variant="solid" className="min-w-28">
          {label}
        </Btn>
        {skips.map((s) => (
          <Btn key={s} onClick={() => seekBy(s)}>{s}秒後</Btn>
        ))}
        <Btn onClick={() => seekTo(0)}>音声最初へ</Btn>
      </div>

      <div role="status">
        {status === "loading" && (
          <Notice action={slow ? retry : undefined}>
            {slow ? "読み込みに時間がかかっています。電波を確かめてください。" : "音声を読み込んでいます…"}
          </Notice>
        )}
        {status === "error" && (
          <Notice error action={retry}>音声を再生できませんでした。電波を確かめて、もう一度試してください。</Notice>
        )}
      </div>

      <div className="mt-6">
        <div className="text-center text-sm mb-2">{formatRate(rate)}倍</div>
        <div className="flex items-center gap-3">
          <Btn onClick={() => setRate((r) => Math.max(0.5, +(r - 0.1).toFixed(2)))}>遅</Btn>
          <input
            type="range" min={0.5} max={1.5} step={0.05} value={rate} aria-label="速さ"
            onChange={(e) => setRate(parseFloat(e.target.value))}
            className="flex-1 min-w-0 accent-black"
          />
          <Btn onClick={() => setRate((r) => Math.min(1.5, +(r + 0.1).toFixed(2)))}>速</Btn>
        </div>
      </div>
    </div>
  );
}

function Notice({ children, action, error }: { children: React.ReactNode; action?: () => void; error?: boolean }) {
  return (
    <div className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl px-3 py-2 text-sm ${error ? "bg-red-50 text-red-800" : "bg-neutral-100 text-neutral-700"}`}>
      <span>{children}</span>
      {action && <Btn onClick={action}>もう一度試す</Btn>}
    </div>
  );
}

/** 0.6 → "0.6"、0.65 → "0.65" */
function formatRate(rate: number) {
  return rate.toFixed(2).replace(/0$/, "");
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
