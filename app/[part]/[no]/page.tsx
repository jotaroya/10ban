import type { Metadata } from "next";
import { ListeningApp } from "../../ListeningApp";
import { PART_COUNT, TRACKS_PER_PART, range } from "../../rounds";

type Props = { params: Promise<{ part: string; no: string }> };

export const dynamicParams = false;
export const generateStaticParams = () =>
  range(PART_COUNT).flatMap((part) => range(TRACKS_PER_PART).map((no) => ({ part: `${part}`, no: `${no}` })));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { part, no } = await params;
  return { title: `Part ${part} 第${no}回｜リスニング10番勝負` };
}

export default function RoundPage() {
  return <ListeningApp />;
}
