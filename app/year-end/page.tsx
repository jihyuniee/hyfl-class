"use client";

import { useEffect, useState, type CSSProperties } from "react";
import styles from "./winter.module.css";
import { Reflection } from "./Paperless";
import { PostcardWall } from "./PostcardWall";
import { STUDENTS } from "@/components/lib/students";

const stages = [
  { name: "비밀 카드", time: "0–5분", title: "내 번호로 시작", art: "gift" },
  { name: "회고와 힌트", time: "5–23분", title: "한 해 돌아보기", art: "letters" },
  { name: "추리와 공개", time: "23–30분", title: "다른 두 명 찾기", art: "globe" },
];

const classmates = STUDENTS.filter((student) => student.no.startsWith("202"));
const teacherNames = [
  "신동명", "이재호", "박의경", "구미연", "노재호", "신수진", "유지민", "김진아",
  "김담이", "조홍매", "김영은", "표은식", "강민지", "류찬근", "이영훈", "크래그",
  "최규동", "이수영", "김민진", "정규성", "이채린", "이지현",
];
const cardNames = [...new Set([...classmates.map(({ name }) => name), ...teacherNames])];
const seatNo = (id: string) => Number(id.slice(-2));

type Round = { majority: string; minority: string; cards: Record<string, string> };

function pickTwo<T>(items: T[]) {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2));
  const first = a % items.length;
  const second = (first + 1 + b % (items.length - 1)) % items.length;
  return [items[first], items[second]];
}

const prompts = [
  ["가장 감사한 일", "고맙다고 말하고 싶은 사람이나 일이 있었나요?"],
  ["가장 힘들었던 순간", "그때 나에게 힘이 된 것은 무엇이었나요?"],
  ["3학년이 되는 내 결심", "언제, 무엇을 해 보고 싶은가요?"],
  ["친구들에게 남기고 싶은 말", "우리 반 친구들에게 남기고 싶은 말을 한 문장으로 적어요."],
];

const snowflakes = Array.from({ length: 38 }, (_, index) => ({
  "--left": `${(index * 37) % 100}%`,
  "--size": `${3 + (index * 13) % 7}px`,
  "--duration": `${6 + (index * 7) % 10}s`,
  "--delay": `-${(index * 47) % 96 / 10}s`,
  "--drift": `${index % 2 === 0 ? 42 : -34}px`,
}) as CSSProperties);

export default function YearEndPage() {
  const [stage, setStage] = useState(0);
  const [guestToken, setGuestToken] = useState<string | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [absent, setAbsent] = useState("");
  const [roundMessage, setRoundMessage] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const [guesses, setGuesses] = useState(["", ""]);
  const [result, setResult] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = new URLSearchParams(location.hash.slice(1)).get("postcards");
    if (token) {
      setGuestToken(token);
      setStage(1);
    } else if (params.has("code") || params.has("error") || location.hash === "#postcards") {
      setStage(1);
    }
  }, []);

  function start() {
    if (round && !window.confirm("열어 본 카드와 추리 결과를 지우고 새 판을 시작할까요?")) return;
    const excluded = absent.trim() ? absent.trim().split(/[,\s]+/).map(Number) : [];
    if (excluded.some((number) => !classmates.some(({ no }) => seatNo(no) === number))) {
      setRoundMessage("빠지는 학생 번호를 1~23 사이로 입력해 주세요.");
      return;
    }
    const players = classmates.filter(({ no }) => !excluded.includes(seatNo(no)));
    if (players.length < 5) {
      setRoundMessage("다른 이름 카드 두 장을 포함해 플레이하려면 다섯 명 이상이 필요해요.");
      return;
    }
    const [majority, minority] = pickTwo(cardNames);
    const different = pickTwo(players);
    setRound({ majority, minority, cards: Object.fromEntries(players.map((player) => [
      player.no, different.includes(player) ? minority : majority,
    ])) });
    setRoundMessage("");
    setOpened([]);
    setActive(null);
    setGuesses(["", ""]);
    setResult(false);
  }

  const players = round ? classmates.filter(({ no }) => Object.hasOwn(round.cards, no)) : classmates;
  const different = round ? players.filter(({ no }) => round.cards[no] === round.minority).map(({ no }) => no) : [];

  return (
    <div className={styles.winter}>
      <header className={styles.hero}>
        <div>
          <p className={styles.label}>2학년 2반의 크리스마스</p>
          <h1>우리 반의 겨울</h1>
          <p>30분 동안 한 해를 돌아보며, 다른 이름 카드를 받은 두 사람을 찾아요.</p>
        </div>
        <div aria-hidden="true" className={styles.treeScene}>
          <div className={styles.art} data-art="tree" />
          <div className={styles.sparkles}>
            {Array.from({ length: 16 }, (_, index) => <span key={index} />)}
          </div>
          <div className={styles.snowfall}>
            {snowflakes.map((style, index) => <span key={index} style={style}>{index % 7 === 0 ? "❄" : ""}</span>)}
          </div>
        </div>
      </header>
      <nav className={styles.stages} aria-label="연말 활동 단계">
        {stages.map((item, index) => (
          <button type="button" key={item.name} data-card={item.art} aria-pressed={stage === index} aria-controls="winter-activity" onClick={() => {
            setActive(null);
            setStage(index);
            const panel = document.getElementById("winter-activity");
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            panel?.focus({ preventScroll: true });
            panel?.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
          }}>
            <span className={styles.stageText}>
              <small>{item.name} · {item.time}</small>
              <strong>{item.title}</strong>
              <span aria-hidden="true" className={styles.openMark}>열기 ↗</span>
            </span>
            <span aria-hidden="true" className={styles.art} data-art={item.art} />
          </button>
        ))}
      </nav>
      <section id="winter-activity" className={styles.paper} aria-labelledby="activity-heading" tabIndex={-1}>
        <div key={stage} className={styles.unwrapped}>
        <h2 id="activity-heading">{stages[stage].title}</h2>
        {stage === 0 && <>
          <p>카드에는 우리 반 친구 또는 교과 선생님의 이름이 들어 있어요. 딱 두 장만 나머지와 다른 이름을 받아요. 자기 카드가 다수 쪽인지 소수 쪽인지는 알려주지 않아요.</p>
          {roundMessage && <p role="alert">{roundMessage}</p>}
          {!round ? <>
            <label>오늘 카드 확인을 못 하는 학생 번호<input value={absent} onChange={(event) => setAbsent(event.target.value)} placeholder="예: 3, 7 · 모두 참여하면 비워 두세요" /></label>
            <button type="button" className={styles.red} onClick={start}>비밀 카드 섞기</button>
          </> : <>
            <p>전자칠판 공유를 잠시 끄고, 기기 한 대에서 자기 번호를 눌러요. 이름을 기억한 뒤 꼭 가리고 다음 친구에게 넘겨요. <strong>{opened.length}/{players.length}명 확인</strong></p>
            {active ? <div className={styles.privateCard} key={active}>
              <p>{seatNo(active)}번의 비밀 카드</p>
              <strong>{round.cards[active]}</strong>
              <button type="button" className={styles.red} onClick={() => {
                setOpened((previous) => previous.includes(active) ? previous : [...previous, active]);
                setActive(null);
              }}>이름 가리고 다음 사람에게</button>
            </div> : <div className={styles.numberCards} aria-label="자기 번호 카드">
              {players.map(({ no, name }) => <button key={no} type="button" disabled={opened.includes(no) || result} onClick={() => setActive(no)}>
                {seatNo(no)}번 {name}{opened.includes(no) && <span>확인</span>}
              </button>)}
            </div>}
          </>}
        </>}
        {stage === 1 && <>
          <p><strong>5–11분 · 혼자 회고</strong>　감사한 일, 힘들었던 순간, 3학년 결심은 세 가지씩, 친구들에게 남기고 싶은 말은 한 문장만 적어요. 힘들었던 순간은 공유하고 싶은 범위에서 적어요.</p>
          <div className={styles.cards}>{prompts.map(([title, hint]) => <article key={title}><h3>{title}</h3><p>{hint}</p></article>)}</div>
          <Reflection />
          <PostcardWall guestToken={guestToken} />
          <p><strong>11–23분 · 회고 한 문장과 힌트 한 문장</strong>　원으로 앉아 한 사람당 25초 정도 말해요. 먼저 나누고 싶은 올해 이야기 하나를 말하고, 이어서 카드 속 친구의 이름을 빼고 좋은 특징이나 함께한 장면을 한 문장으로 설명해요.</p>
          <p>예를 들어 “올해 체육대회가 기억에 남아요. 제 카드의 친구는 응원할 때 먼저 분위기를 띄워 줬어요.” 다른 친구들의 힌트가 어느 지점에서 갈리는지 들어 보세요.</p>
        </>}
        {stage === 2 && <>
          <p><strong>23–28분 · 최종 추리</strong>　서로 다른 친구를 설명하는 것 같았던 힌트 두 개를 찾아요. 모둠에서 비교한 뒤, 반 전체가 의심하는 번호 두 개를 정해 입력해요.</p>
          {round ? result ? <div className={styles.privateCard}>
            <h3>서로 다른 이름은 무엇이었을까요?</h3>
            <p><strong>{round.majority}</strong> {players.length - different.length}장 · <strong>{round.minority}</strong> 2장</p>
            <p>다른 이름을 받은 번호는 <strong>{different.map(seatNo).sort((a, b) => a - b).join("번, ")}번</strong></p>
            <p>반의 최종 지목은 {guesses.filter((id) => different.includes(id)).length}명 적중!</p>
          </div> : <form className={styles.form} onSubmit={(event) => { event.preventDefault(); if (opened.length === players.length && guesses.every(Boolean)) setResult(true); }}>
            <div className={styles.numberGuesses}>{guesses.map((guess, i) => <label key={i}>후보 {i + 1}
              <select value={guess} required onChange={(event) => setGuesses(guesses.map((value, j) => i === j ? event.target.value : value))}>
                <option value="">번호 선택</option>
                {players.filter(({ no }) => no !== guesses[1 - i]).map(({ no, name }) => <option key={no} value={no}>{seatNo(no)}번 {name}</option>)}
              </select>
            </label>)}</div>
            {opened.length < players.length && <p>아직 카드 {players.length - opened.length}장이 남아 있어요. 첫 번째 단계에서 확인해 주세요.</p>}
            <button className={styles.red} disabled={opened.length !== players.length || !guesses.every(Boolean)}>두 번호로 확정하고 정답 공개</button>
          </form> : <p>첫 번째 카드에서 판을 시작하면 후보 번호를 고를 수 있어요.</p>}
          <p><strong>28–30분 · 마무리</strong>　정체가 갈린 힌트 하나를 다시 들어 보고, 3학년 결심이나 담벼락 엽서 한두 줄을 읽은 뒤 학생 진행으로 넘겨요.</p>
          {result && <button type="button" onClick={() => { if (window.confirm("이번 판의 카드와 결과를 닫을까요?")) { setRound(null); setResult(false); setStage(0); } }}>게임 마치기</button>}
        </>}
        </div>
      </section>
      {round && <details className={styles.paper}>
        <summary>진행용 도구</summary>
        <button type="button" onClick={start}>비밀 카드 다시 섞기</button>
      </details>}
    </div>
  );
}
