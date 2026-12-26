"use client";
import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BASE_PATH, Group, Hero, MoveRow, PlayerCard, SiteHeader } from "./ui";
import { PART_COUNT, TRACKS_PER_PART, range } from "./rounds";
import { useAudioPlayer } from "./useAudioPlayer";

// ===============================================
// リスニング10番勝負
// 置き場所: 10ban/public/audio/リスニング10番勝負Part{1..5}/{part}-{1..10}.mp3
// ===============================================

type Round = { part: number; track: number };

function buildSrc(part: number, track: number) {
  return `${BASE_PATH}/audio/リスニング10番勝負Part${part}/${part}-${track}.mp3`;
}

/** 住所 /<Part>/<回>/ が、開いている回。紙のQRもこの住所を指すので変えない */
function readRound(pathname: string): Round | null {
  const m = pathname.match(/^\/(\d+)\/(\d+)\/?$/);
  return m ? { part: +m[1], track: +m[2] } : null;
}

// ページを読み直さずに住所だけ変える。同じ <audio> を使い回すので、選んだ速さが残る
function go(path: string) {
  window.history.pushState(null, "", `${BASE_PATH}${path}`);
  window.scrollTo(0, 0);
}
const open = (part: number, track: number) => go(`/${part}/${track}/`);
const goTop = () => go("/");

// 次の回。Part の最後なら次の Part へ。全部終わったら最初へ
function goNext({ part, track }: Round) {
  if (track < TRACKS_PER_PART) open(part, track + 1);
  else open(part < PART_COUNT ? part + 1 : 1, 1);
}

export function ListeningApp() {
  const pathname = usePathname();
  const round = readRound(pathname);
  const [last, setLast] = useState<Round | null>(null); // 最後に開いた回
  const player = useAudioPlayer();
  const { load, stop } = player;

  useEffect(() => {
    const r = readRound(pathname);
    if (r) {
      load(buildSrc(r.part, r.track));
      setLast(r);
    } else stop();
  }, [pathname, load, stop]);

  return (
    <>
      <SiteHeader name="リスニング10番勝負" onHome={goTop} />
      {/* 音声は1つだけ。画面を切り替えても使い回す */}
      <audio {...player.audioProps} />
      <main>
        {!round ? (
          <>
            <Hero small="英語リスニング" title="Partと 回を えらぶ" />
            {range(PART_COUNT).map((p) => (
              <Group key={p} title={`Part ${p}`} count={`${TRACKS_PER_PART}回`} grid="n5">
                {range(TRACKS_PER_PART).map((t) => (
                  <button
                    type="button" key={t} className="qb"
                    aria-pressed={last?.part === p && last.track === t}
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
            <MoveRow onTop={goTop} onNext={() => goNext(round)} next="つぎの 回" />
          </>
        )}
      </main>
    </>
  );
}
