"use client";
import React, { useState } from "react";
import { BASE_PATH, Group, Hero, MoveRow, PlayerCard, SiteHeader } from "./ui";
import { useAudioPlayer } from "./useAudioPlayer";

// ===============================================
// リスニング10番勝負
// 置き場所: 10ban/public/audio/リスニング10番勝負Part{1..5}/{part}-{1..10}.mp3
// ===============================================

const PART_COUNT = 5;
const TRACKS_PER_PART = 10;

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

function buildSrc(part: number, track: number) {
  return `${BASE_PATH}/audio/リスニング10番勝負Part${part}/${part}-${track}.mp3`;
}

export default function ListeningApp() {
  const [screen, setScreen] = useState<"top" | "player">("top");
  const [round, setRound] = useState<{ part: number; track: number } | null>(null); // 最後に開いた回
  const player = useAudioPlayer();

  const open = (part: number, track: number) => {
    player.load(buildSrc(part, track));
    setRound({ part, track });
    setScreen("player");
    window.scrollTo(0, 0);
  };

  const goTop = () => {
    player.stop();
    setScreen("top");
    window.scrollTo(0, 0);
  };

  // 次の回。Part の最後なら次の Part へ。全部終わったら最初へ
  const goNext = (part: number, track: number) => {
    if (track < TRACKS_PER_PART) open(part, track + 1);
    else open(part < PART_COUNT ? part + 1 : 1, 1);
  };

  return (
    <>
      <SiteHeader name="リスニング10番勝負" onHome={goTop} />
      {/* 音声は1つだけ。画面を切り替えても使い回す */}
      <audio {...player.audioProps} />
      <main>
        {screen === "top" || !round ? (
          <>
            <Hero small="英語リスニング" title="Partと 回を えらぶ" />
            {range(PART_COUNT).map((p) => (
              <Group key={p} title={`Part ${p}`} count={`${TRACKS_PER_PART}回`} grid="n5">
                {range(TRACKS_PER_PART).map((t) => (
                  <button
                    type="button" key={t} className="qb"
                    aria-pressed={round?.part === p && round.track === t}
                    onClick={() => open(p, t)}
                  >
                    第{t}回
                  </button>
                ))}
              </Group>
            ))}
          </>
        ) : (
          <>
            <PlayerCard
              player={player} skips={[3, 10]}
              no={`Part ${round.part} 第${round.track}回`} title="1回分を 通しで"
            />
            <MoveRow onTop={goTop} onNext={() => goNext(round.part, round.track)} next="つぎの 回" />
          </>
        )}
      </main>
    </>
  );
}
