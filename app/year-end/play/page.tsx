"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import styles from "./play.module.css";

const pairs = [["명탐정 코난", "셜록 홈즈"], ["아이언맨", "배트맨"], ["마리오", "루이지"]];
const awards = [
  { title: "일단 연락해 봐 상", question: "수학여행 중 길을 잃으면 가장 먼저 상황을 정리할 것 같은 친구는?" },
  { title: "이 장면 다시 보기 상", question: "올해 우리 반에서 가장 웃겼던 장면의 주인공은?" },
  { title: "카메라 밖 MVP상", question: "조용히 친구들을 챙겨 줘서 고마웠던 친구는?" },
];
type Vote = { recipient: string; reason: string };
type Phase = "setup" | "cards" | "talk" | "result";

export default function WinterPlay() {
  const [mode, setMode] = useState<"mafia" | "awards">("mafia");
  const [roster, setRoster] = useState("");
  const [players, setPlayers] = useState<string[]>([]);
  const [pair, setPair] = useState(0);
  const [common, setCommon] = useState(pairs[0][0]);
  const [rare, setRare] = useState(pairs[0][1]);
  const [odd, setOdd] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("setup");
  const [turn, setTurn] = useState(0);
  const [card, setCard] = useState(false);
  const [suspects, setSuspects] = useState(["", ""]);
  const [error, setError] = useState("");
  const [category, setCategory] = useState(0);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [shown, setShown] = useState(0);
  const [ceremony, setCeremony] = useState(false);

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const names = roster.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
    if (names.length < 4 || names.length > 40 || new Set(names).size !== names.length) {
      setError("겹치지 않는 이름 또는 번호를 4~40개 입력해 주세요.");
      return;
    }
    if (mode === "mafia" && (!common.trim() || !rare.trim() || common.trim() === rare.trim())) {
      setError("서로 다른 인물 두 명을 입력해 주세요.");
      return;
    }
    setPlayers(names);
    setError("");
    if (mode === "mafia") {
      const random = crypto.getRandomValues(new Uint32Array(2));
      const first = random[0] % names.length;
      const second = (first + 1 + random[1] % (names.length - 1)) % names.length;
      setOdd([names[first], names[second]]);
      setPhase("cards");
    } else {
      setPhase("talk");
    }
  }

  function reset(nextMode = mode) {
    if (phase !== "setup" && !window.confirm("지금 진행 중인 게임을 닫고 처음부터 시작할까요?")) return;
    setMode(nextMode);
    setPhase("setup");
    setTurn(0);
    setCard(false);
    setSuspects(["", ""]);
    setError("");
    setCategory(0);
    setVotes([]);
    setCeremony(false);
    setShown(0);
  }

  function vote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setVotes([...votes, { recipient: String(data.get("recipient")), reason: String(data.get("reason") ?? "").trim() }]);
    event.currentTarget.reset();
  }

  const award = awards[category];
  const ranked = players.map((name) => ({
    name, votes: votes.filter((entry) => entry.recipient === name),
  })).filter((item) => item.votes.length).sort((a, b) => b.votes.length - a.votes.length);
  const ranks = [...new Set(ranked.map((item) => item.votes.length))].slice(0, 3).reverse();

  return <div className={styles.game}>
    <Link href="/year-end" className={styles.back}>우리 반의 겨울</Link>
    <header><h1>2반 겨울 게임룸</h1><p>한 바퀴 돌며 힌트를 말하고, 우리 반의 주인공을 축하해요.</p></header>
    <nav aria-label="게임 선택" className={styles.games}>
      <button type="button" aria-pressed={mode === "mafia"} onClick={() => { if (mode !== "mafia") reset("mafia"); }}>🔎 인물 마피아</button>
      <button type="button" aria-pressed={mode === "awards"} onClick={() => { if (mode !== "awards") reset("awards"); }}>🏆 우리 반 어워즈</button>
    </nav>
    <section className={styles.panel} aria-label={mode === "mafia" ? "인물 마피아 진행" : "우리 반 어워즈 진행"}>
      {phase === "setup" && <form onSubmit={start}>
        <h2>{mode === "mafia" ? "딱 두 명만 다른 인물" : "우리 반 시상식 열기"}</h2>
        <p>{mode === "mafia" ? "각자 자기 카드만 보고, 인물의 이름 없이 힌트 한 문장씩 말해요. 마지막에 인물이 다른 두 명을 찾습니다." : "부문별로 친구 한 명에게 투표하고, 무대에서 결과를 한 순위씩 발표해요."}</p>
        <p>진행 기기 한 대를 돌려 쓰고, 비밀 카드와 투표 화면을 열 때는 전자칠판 공유를 잠깐 끄세요. 진행 기록은 현재 탭을 닫거나 새로고침하면 사라져요.</p>
        <label>참가자 이름 또는 번호<textarea value={roster} onChange={(e) => setRoster(e.target.value)} rows={3} maxLength={1200} placeholder="쉼표 또는 줄바꿈으로 구분" required /></label>
        <button type="button" onClick={() => setRoster(Array.from({ length: 23 }, (_, n) => String(n + 1) + "번").join(", "))}>23명 번호 채우기</button>
        {mode === "mafia" && <>
          <label>인물 조합<select value={pair} onChange={(e) => {
            const index = Number(e.target.value); setPair(index);
            if (pairs[index]) { setCommon(pairs[index][0]); setRare(pairs[index][1]); }
          }}>{pairs.map(([a, b], i) => <option key={a} value={i}>{a} / {b}</option>)}<option value={pairs.length}>직접 입력</option></select></label>
          {pair === pairs.length && <div className={styles.fields}>
            <label>다수가 받을 인물<input value={common} onChange={(e) => setCommon(e.target.value)} maxLength={70} required /></label>
            <label>두 명만 받을 인물<input value={rare} onChange={(e) => setRare(e.target.value)} maxLength={70} required /></label>
          </div>}
        </>}
        <button className={styles.primary}>{mode === "mafia" ? "비밀 카드 섞기" : "1부문 투표 열기"}</button>
      </form>}
      {mode === "mafia" && phase === "cards" && <div className={styles.center}>
        <p>{turn + 1} / {players.length}</p><h2>{players[turn]} 차례</h2>
        {card ? <><div className={styles.secret}>{odd.includes(players[turn]) ? rare : common}</div><button className={styles.primary} onClick={() => {
          setCard(false);
          if (turn + 1 === players.length) setPhase("talk"); else setTurn(turn + 1);
        }}>가리고 {turn + 1 === players.length ? "힌트 시작" : "다음 사람에게"}</button></> : <button className={styles.primary} onClick={() => setCard(true)}>내 카드만 보기</button>}
      </div>}
      {mode === "mafia" && phase === "talk" && <>
        <h2>한 사람씩 힌트 한 문장</h2>
        <p>기기 공유를 다시 켜도 돼요. 첫 바퀴는 이름을 빼고, 다음에는 수상한 사람에게만 힌트 한 번 더! 연말 회고와 같이 한다면 기억에 남는 일 한 가지에 힌트 한 문장을 덧붙여도 좋아요.</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!suspects[0] || !suspects[1] || suspects[0] === suspects[1]) { setError("서로 다른 두 사람을 골라 주세요."); return; }
          setError(""); setPhase("result");
        }}>
          <h3>다른 인물을 받은 두 명을 지목해요</h3>
          <div className={styles.fields}>{suspects.map((name, i) => <label key={i}>후보 {i + 1}<select value={name} required onChange={(e) => setSuspects(suspects.map((value, j) => j === i ? e.target.value : value))}>
            <option value="">선택</option>{players.map((player) => <option key={player}>{player}</option>)}
          </select></label>)}</div>
          <button className={styles.primary}>최종 지목 · 정체 공개</button>
        </form>
      </>}
      {mode === "mafia" && phase === "result" && <div className={styles.center}>
        <h2>두 사람의 정체</h2>
        <div className={styles.secret}>{odd.join(" · ")}</div>
        <p>다수의 인물은 <strong>{common}</strong>, 두 사람이 받은 인물은 <strong>{rare}</strong>였어요.</p>
        <p>최종 지목에서 {suspects.filter((name) => odd.includes(name)).length}명 적중!</p>
        <p>“언제 내가 다른 인물이라는 걸 눈치챘어?”</p>
      </div>}
      {mode === "awards" && phase !== "setup" && <>
        <p>{category + 1} / {awards.length} 부문</p><h2>{award.title}</h2><p>{award.question}</p>
        {!ceremony ? <>
          <p>{votes.length} / {players.length}명 투표</p>
          {votes.length < players.length && <form onSubmit={vote} key={votes.length}>
            <p>{players[votes.length]} 차례 · 선택을 마치면 다음 친구에게 넘겨요.</p>
            <label>추천할 친구<select name="recipient" required defaultValue=""><option value="" disabled>한 명 고르기</option>{players.filter((name) => name !== players[votes.length]).map((name) => <option key={name}>{name}</option>)}</select></label>
            <label>추천 이유 한 줄<input name="reason" maxLength={120} placeholder="시상식에서 함께 읽어도 좋은 말" /></label>
            <button className={styles.primary}>투표하고 화면 가리기</button>
          </form>}
          {votes.length > 0 && <button type="button" onClick={() => setCeremony(true)}>투표 마감 · 시상식 시작</button>}
        </> : <div className={styles.center}>
          {ranks.slice(0, shown).map((count) => <article className={styles.podium} key={count}>
            <h3>{ranks.length - ranks.indexOf(count)}등</h3>
            {ranked.filter((item) => item.votes.length === count).map((item) => <div key={item.name}><strong>{item.name}</strong> · {count}표
              {item.votes.find((entry) => entry.reason) && <p>“{item.votes.find((entry) => entry.reason)?.reason}”</p>}
            </div>)}
          </article>)}
          {shown < ranks.length ? <button className={styles.primary} key={shown} onClick={() => setShown(shown + 1)}>{ranks.length - shown}등 발표</button>
            : category + 1 < awards.length ? <button className={styles.primary} onClick={() => { setCategory(category + 1); setVotes([]); setShown(0); setCeremony(false); }}>다음 부문 열기</button>
              : <p>축하합니다! 수상 소감 한마디 들어볼까요?</p>}
        </div>}
      </>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
    {phase !== "setup" && <button type="button" onClick={() => reset()}>게임 다시 준비하기</button>}
  </div>;
}
