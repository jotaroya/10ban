"use client";
import React, { Fragment, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BASE_PATH, Group, Hero, MoveRow, PlayerCard, SiteHeader, SourceRow } from "./ui";
import { PART_COUNT, TRACKS_PER_PART, range } from "./rounds";
import { useAudioPlayer } from "./useAudioPlayer";
import { KaisetsuPanel, useKaisetsu } from "./Kaisetsu";
import kaisetsuIndex from "./kaisetsuIndex.json";
import questionIndex from "./questionIndex.json";

// ===============================================
// リスニング10番勝負
// 置き場所: 10ban/public/audio/リスニング10番勝負Part{1..5}/{part}-{1..10}.mp3
// 問題ごとの音声: 10ban/public/audio/q/{part}-{回}/{id}.mp3（scripts/split-questions.mjs で作る）
// ===============================================

type Round = { part: number; track: number };
type Question = { id: string; label: string; seconds: number };

const FULL = "full"; // 1回分を通しで

function buildSrc(part: number, track: number) {
  return `${BASE_PATH}/audio/リスニング10番勝負Part${part}/${part}-${track}.mp3`;
}

const buildQuestionSrc = (part: number, track: number, id: string) =>
  `${BASE_PATH}/audio/q/${part}-${track}/${id}.mp3`;

const questionsOf = ({ part, track }: Round) =>
  (questionIndex as Record<string, Question[]>)[`${part}-${track}`] ?? [];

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
  const [selected, setSelected] = useState(FULL); // 今の回で選んでいる音声（通し か 問題）
  const [opened, setOpened] = useState<string | null>(null); // 解説を開いている問題
  const ksKey = round ? `${round.part}-${round.track}` : "";
  const ks = useKaisetsu(kaisetsuIndex.includes(ksKey) ? ksKey : null, BASE_PATH);
  const player = useAudioPlayer();
  const { load, stop } = player;

  useEffect(() => {
    const r = readRound(pathname);
    setSelected(FULL);
    setOpened(null);
    if (r) {
      load(buildSrc(r.part, r.track));
      setLast(r);
    } else stop();
  }, [pathname, load, stop]);

  const questions = round ? questionsOf(round) : [];
  const current = questions.find((q) => q.id === selected);

  // 選んでいる物をもう一度押すと、止める・続きから鳴らす
  const select = (r: Round, id: string) => {
    if (id === selected) {
      if (player.status === "error") player.retry();
      else player.toggle();
      return;
    }
    setSelected(id);
    load(id === FULL ? buildSrc(r.part, r.track) : buildQuestionSrc(r.part, r.track, id), true);
  };

  const playLine = (r: Round) => (id: string, [from, to]: [number, number]) => {
    setSelected(id);
    player.playSpan(buildQuestionSrc(r.part, r.track, id), from, to);
  };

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
              no={`Part ${round.part} 第${round.track}回`} title={current?.label ?? "1回分を 通しで"}
            />
            {questions.length > 0 && (
              <Group title={ks ? "問題ごとに 聞く・解説" : "問題ごとに 聞く"} count="おすと すぐ 鳴ります" grid="n2">
                <SourceRow label="1回分を 通しで 聞く" active={selected === FULL} status={player.status} onClick={() => select(round, FULL)} />
                {questions.map((q) => {
                  const row = (
                    <SourceRow
                      key={q.id} label={q.label} seconds={q.seconds}
                      active={selected === q.id} status={player.status} onClick={() => select(round, q.id)}
                    />
                  );
                  if (!ks?.units[q.id]) return row;
                  const open = opened === q.id;
                  return (
                    <Fragment key={q.id}>
                      <div className="krow">
                        {row}
                        <button type="button" className="kbtn" aria-expanded={open} aria-label={`${q.label} の解説`} onClick={() => setOpened(open ? null : q.id)}>解説</button>
                      </div>
                      {open && (
                        <KaisetsuPanel
                          data={ks} unitId={q.id} picBase={`${BASE_PATH}/kaisetsu/pic/${ksKey}`} flagBase={ksKey}
                          now={{ unit: selected, time: player.time, playing: player.status === "playing" }}
                          playLine={playLine(round)} onClose={() => setOpened(null)}
                        />
                      )}
                    </Fragment>
                  );
                })}
              </Group>
            )}
            <MoveRow onTop={goTop} onNext={() => goNext(round)} next="つぎの 回" />
          </>
        )}
      </main>
    </>
  );
}
