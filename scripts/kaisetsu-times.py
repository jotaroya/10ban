#!/usr/bin/env python3
"""解説の1文ごとに、問題ごとの音声の中の「何秒から何秒か」を調べて、サイトが読む public/kaisetsu/*.json を作る。
使い方: python3 scripts/kaisetsu-times.py <kaisetsu/回.json> <問題ごとの音声のフォルダ> <出力.json>
必要: pip install pocketsphinx、ffmpeg
音声認識に「台本にある文だけ」を聞かせて、文の時刻を出す。台本の全文が順番どおり見つからなければ止まる。
「？」が出た文は、時刻がずれている。前に日本語（［登校中の対話］など）が入っている問題は、
英文が始まる少し前の秒を "from" に書くと直る。短い Oh! などは、合っていても「？」になることがある。"""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pocketsphinx import Decoder, Config

EXTRA = {  # 辞書にない名前
    "maina": "M AY N AH", "masato": "M AH S AA T OW", "akiko": "AH K IY K OW",
    "l": "EH L", "z": "Z IY", "e": "IY",
    "flowerpots": "F L AW ER P AA T S", "good-by": "G UH D B AY",
}
ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()

def number(n):
    """数字を読みに直す（8,000 → eight thousand、1999 → nineteen ninety nine）"""
    if n < 20: return [ONES[n]]
    if n < 100: return [TENS[n // 10]] + ([ONES[n % 10]] if n % 10 else [])
    if 1100 <= n < 2000: return number(n // 100) + (number(n % 100) if n % 100 else ["hundred"])
    if n < 1000: return [ONES[n // 100], "hundred"] + (["and"] + number(n % 100) if n % 100 else [])
    return number(n // 1000) + ["thousand"] + (number(n % 1000) if n % 1000 else [])
ORD = dict(zip("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 20 25".split(), "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth twentieth twenty-fifth".split()))
FILL = ["question", "question one", "question two", "question three", "number one", "number two", "number three", "number four", "a", "b", "c"]

def words(en):
    t = re.sub(r"\b(\d+)(?:st|nd|rd|th)\b", lambda m: ORD.get(m[1], m[0]), en.lower()).replace("’", "'").replace(" '", "'").replace("u.s.", "u s").replace("-", " ").replace("mr.", "mister").replace("mrs.", "missus")
    t = re.sub(r"\b\d{3} \d{4}\b", lambda m: " ".join("oh" if c == "0" else ONES[int(c)] for c in m[0] if c != " "), t)  # 電話番号は1けたずつ読む
    t = re.sub(r"(?<=\d),(?=\d)", "", t)
    return [x for w in re.findall(r"[a-z']+|\d+", t) for x in (["oh"] + number(int(w)) if w[0] == "0" and len(w) == 2 else number(int(w)) if w.isdigit() else [w.strip("'")]) if x]

def romaji(w):
    """日本語の名前・言葉（keiko、furoshiki など）の読みを、つづりから作る。日本語のつづりでなければ None"""
    V = {"a": "AA", "i": "IY", "u": "UW", "e": "EH", "o": "OW"}
    C = {"k": "K", "s": "S", "t": "T", "n": "N", "h": "HH", "m": "M", "y": "Y", "r": "R", "w": "W", "g": "G", "z": "Z", "d": "D", "b": "B", "p": "P",
         "f": "F", "j": "JH", "sh": "SH", "ch": "CH", "ts": "T S", "": ""}
    if not re.fullmatch(r"(?:(?:sh|ch|ts|[kstnhmrgzdbp]y|[kstnhmyrwgzdbpfj])?[aiueo]|n(?![aiueo])|([kstp])(?=\1|[ch]))+", w): return None
    out = []
    for c, v in re.findall(r"(sh|ch|ts|[kstnhmrgzdbp]y|[kstnhmyrwgzdbpfj]?)([aiueo])|n(?![aiueo])", w):
        out += [C.get(c, C.get(c[:1], "") + " Y"), V[v]] if v else ["N"]
    return " ".join(x for x in out if x)

def say(dec, w):
    if w in EXTRA: return EXTRA[w]
    if w.endswith("'s"):
        b = w[:-2]
        p = dec.lookup_word(b) or say(dec, b)
        return p and p + (" IH Z" if p.split()[-1] in ("S", "Z", "SH", "CH", "JH") else " Z")
    return romaji(w)

def read(path, rate=16000):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"], capture_output=True, check=True).stdout

def silences(path):
    err = subprocess.run(["ffmpeg", "-i", path, "-af", "silencedetect=n=-38dB:d=0.12", "-f", "null", "-"], capture_output=True, text=True).stderr
    a = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", err)]
    b = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(a, b + [1e9] * (len(a) - len(b))))

def decoder(sents, grammar):
    dec = Decoder(Config(lm=None, maxhmmpf=3000, loglevel="FATAL"))
    for w in {w for s in sents for w in s}:
        if dec.lookup_word(w) is not None: continue
        p = say(dec, w)
        if not p: raise ValueError(f"辞書にない言葉: {w}（EXTRA に足す）")
        dec.add_word(w, p, True)
    if any("oh" in s for s in sents): dec.add_word("oh(9)", "Z IH R OW", True)   # 0 は zero とも読む
    dec.add_jsgf_string("g", "#JSGF V1.0; grammar g; <fill> = " + " | ".join(FILL) + "; " + grammar)
    dec.activate_search("g")
    return dec

def hear(dec, pcm):
    dec.start_utt(); dec.process_raw(pcm, full_utt=True); dec.end_utt()
    return [(re.sub(r"\(\d+\)$", "", s.word), s.start_frame / 100, (s.end_frame + 1) / 100) for s in (dec.seg() or []) if s.word[0] not in "<[("]

def align(job):
    unit, path, sents, skip, qs = job   # qs＝対話のあとの質問が始まる文の番号（対話2回→質問2回の形もためす）
    pcm = read(path)
    pcm = bytes(int(skip * 16000) * 2) + pcm[int(skip * 16000) * 2:]
    # 1. 台本の順に並べて、時刻を出す（1回読みか2回読みかも、ここで決まる）
    once = " [<fill>] ".join(" ".join(s) for s in sents)
    if qs:
        A, B = [" [<fill>] ".join(" ".join(s) for s in x) for x in (sents[:qs], sents[qs:])]
        rule = f"<a> = [<fill>] {A}; <b> = [<fill>] {B}; <f> = <fill>*; public <s> = <a> <b> <a> <b> | <a> <f> <a> <f> <b> <f> <b>;"
    else: rule = f"<all> = [<fill>] {once}; public <s> = <all> [<all>];"
    segs = hear(decoder(sents, rule), pcm)
    out, pos, reads = [[] for _ in sents], 0, 0
    names = [s[0] for s in segs]
    while True:
        p, got = pos, []
        for s in sents:
            i = next((i for i in range(p, min(p + 4, len(names) - len(s) + 1)) if names[i:i + len(s)] == s), None)
            if i is None: break
            got.append((i, len(s))); p = i + len(s)
        if len(got) < len(sents): break
        for k, (i, n) in enumerate(got): out[k].append([segs[i][1], segs[i + n - 1][2]])
        reads += 1; pos = p
    split = False
    if not reads and qs:
        N = len(sents); order = [*range(qs), *range(qs), *range(qs, N), *range(qs, N)]; p = 0
        for k in order:
            i = next((i for i in range(p, min(p + 60, len(names) - len(sents[k]) + 1)) if names[i:i + len(sents[k])] == sents[k]), None)
            if i is None: break
            out[k].append([segs[i][1], segs[i + len(sents[k]) - 1][2]]); p = i + len(sents[k])
        else: reads = 2; split = True
    sil = silences(path)
    # 文の頭と終わりを、近くの無音に合わせる
    for spans in out:
        for sp in spans:
            st = [e for s, e in sil if abs(e - sp[0]) < .35]; en = [s for s, e in sil if abs(s - sp[1]) < .35]
            sp[0] = round(max(0, (min(st, key=lambda x: abs(x - sp[0])) if st else sp[0]) - .08), 2)
            sp[1] = round((min(en, key=lambda x: abs(x - sp[1])) if en else sp[1]) + .12, 2)
    # 2回とも同じ録音の回は、間隔がそろう。そのとき、そろわない文は、無音の切れ目に合う方の時刻を使う
    if reads == 2 and not split:
        gaps = sorted(s[1][0] - s[0][0] for s in out)
        gap = gaps[len(gaps) // 2]
        if len(gaps) > 2 and sum(abs(g - gap) < .06 for g in gaps) > len(gaps) * .65:
            def off(sp): return min([abs(sp[0] + .08 - e) for _, e in sil] + [9]) + min([abs(sp[1] - .12 - s) for s, _ in sil] + [9])
            for sp in out:
                other = [round(x - gap, 2) for x in sp[1]]
                if max(abs(x - y) for x, y in zip(sp[0], other)) > .15:
                    if off([x + gap for x in other]) < off(sp[0]): sp[0] = other
                    sp[1] = [round(x + gap, 2) for x in sp[0]]
    # 2. 切り出した所だけを聞かせて、台本のどの文に聞こえるかを確かめる（1とは別に当てる）
    free = decoder(sents, "public <s> = " + " | ".join(dict.fromkeys(" ".join(s) for s in sents)) + ";")
    ng = []
    for k, spans in enumerate(out):
        for a, b in spans:
            cut = pcm[int(a * 16000) * 2:int(b * 16000) * 2]
            h = [s[0] for s in hear(free, cut)] if len(cut) > 3200 else []
            if h != sents[k]: ng.append(f"{a}-{b}秒 台本「{' '.join(sents[k])}」→「{' '.join(h)}」")
    return unit, reads, out, ng

if __name__ == "__main__":
    src, folder, dest = sys.argv[1:4]
    data = json.load(open(src, encoding="utf-8"))
    jobs = []
    for u, v in data["units"].items():
        for line in v["lines"]:
            line[1] = [c.split("|") for c in line[1].split(" / ")]
        spoken = [w for w in (words(" ".join(c[1] for c in l[1])) for l in v["lines"]) if w]
        if not spoken: continue
        q = next((i for i, l in enumerate(v["lines"]) if re.match(r"Q(uestion)?\b", l[0])), 0)
        jobs.append((u, f"{folder}/{u}.mp3", spoken, v.pop("from", 0), q))
    bad = 0
    with ProcessPoolExecutor(int(os.environ.get("JOBS", 0)) or None) as ex:
        for u, reads, spans, ng in ex.map(align, sorted(jobs, key=lambda j: -len(j[2]))):
            print(u, f"{reads}回読み・{len(spans)}文", "" if reads else "★台本と合わない", *["\n   ？ " + x for x in ng], flush=True)
            bad += not reads
            it = iter(spans)
            v = data["units"][u]
            v["lines"] = [{"sp": l[0], "ch": l[1], "ja": l[2], "t": next(it) if words(" ".join(c[1] for c in l[1])) else []} for l in v["lines"]]
    if bad: raise SystemExit(f"{bad}本が台本と合わない")
    json.dump(data, open(dest, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
