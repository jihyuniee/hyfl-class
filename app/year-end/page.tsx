"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./winter.module.css";

const stages = [
  { name: "추리", time: "0–10분", title: "비밀 규칙 찾기", art: "gift" },
  { name: "회고", time: "10–17분", title: "올해의 세 가지", art: "letters" },
  { name: "나눔", time: "17–30분", title: "동그랗게 모이기", art: "globe" },
];

const prompts = [
  ["가장 기억에 남는 순간", "다시 떠올리면 웃음이 나는 장면은?"],
  ["가장 감사한 일", "고맙다고 말하고 싶은 사람이나 일이 있었나요?"],
  ["가장 힘들었던 순간", "그때 나에게 힘이 된 것은 무엇이었나요?"],
  ["3학년이 되는 내 결심", "언제, 무엇을 해 보고 싶은가요?"],
];

type Post = { topic: string; note: string };

export default function YearEndPage() {
  const [stage, setStage] = useState(0);
  const [seconds, setSeconds] = useState(1800);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [rules, setRules] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (endsAt === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) setEndsAt(null);
    };
    const timer = window.setInterval(tick, 200);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("hyfl-year-end-wall") ?? "[]");
      if (Array.isArray(saved)) {
        setPosts(saved.filter((item) => item && typeof item.topic === "string" && typeof item.note === "string"));
      }
    } catch {
      // The activity remains usable when browser storage is unavailable.
    }
  }, []);

  function savePosts(next: Post[]) {
    setPosts(next);
    try {
      localStorage.setItem("hyfl-year-end-wall", JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }

  function postNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const note = String(fields.get("note") ?? "").trim().slice(0, 240);
    if (!note) return;
    const topic = String(fields.get("topic") ?? "");
    const saved = savePosts([...posts, { note, topic }]);
    setMessage(saved ? "엽서를 담벼락에 붙였어요." : "이 화면에 붙였어요. 새로고침하면 사라질 수 있어요.");
    form.reset();
  }

  const clock = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");

  return (
    <div className={styles.winter}>
      <header className={styles.hero}>
        <div>
          <p className={styles.label}>2학년 2반의 크리스마스</p>
          <h1>우리 반의 겨울</h1>
          <p>비밀 규칙을 찾고, 함께 보낸 한 해를 돌아봐요.</p>
          <div className={styles.timer}>
            <span aria-label="남은 활동 시간">{clock}</span>
            <button type="button" className={styles.red} disabled={!seconds} onClick={() => {
              if (endsAt !== null) {
                setSeconds(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
                setEndsAt(null);
              } else {
                setEndsAt(Date.now() + seconds * 1000);
              }
            }}>{endsAt !== null ? "일시정지" : seconds === 1800 ? "30분 시작" : "계속하기"}</button>
            <button type="button" className={styles.reset} onClick={() => { setEndsAt(null); setSeconds(1800); }}>초기화</button>
          </div>
        </div>
        <div aria-hidden="true" className={styles.treeScene}>
          <div className={styles.art} data-art="tree" />
          <span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span>
        </div>
      </header>
      <nav className={styles.stages} aria-label="연말 활동 단계">
        {stages.map((item, index) => (
          <button type="button" key={item.name} data-card={item.art} aria-pressed={stage === index} aria-controls="winter-activity" onClick={() => {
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
          <p>다현이와 인아가 진행합니다. 네 사람이 공유하는 비밀 규칙의 신호와 행동을 찾아보세요.</p>
          <ol>
            <li><strong>0–4분</strong> · 모둠별로 누가 어떤 신호 뒤에 무엇을 했는지 목격담을 맞춰요.</li>
            <li><strong>4–6분</strong> · 종이에 의심되는 4명과 알아낸 규칙 1개를 쓰고 비밀투표해요.</li>
            <li><strong>6–10분</strong> · 진행 학생이 득표 상위 4명을 발표하고, 선생님이 마피아와 정답 규칙을 공개해요.</li>
          </ol>
          <button type="button" className={styles.red} aria-expanded={showRules} aria-controls="winter-answer" onClick={() => setShowRules(!showRules)}>
            {showRules ? "정답 접기" : "투표가 끝났어요 · 규칙 공개"}
          </button>
          <div id="winter-answer" hidden={!showRules} className={styles.answer}>
            <p>{rules.trim() || "선생님이 실시한 비밀 규칙과 마피아의 정체를 발표합니다."}</p>
            <p>마피아를 3명 이상 찾고 실제 규칙의 신호와 행동을 하나 이상 맞히면 우리 반의 추리 성공!</p>
          </div>
        </>}
        {stage === 1 && <>
          <p>종이나 개인 메모에 세 가지씩 써 봐요. 한두 가지만 적거나 건너뛰어도 괜찮아요.</p>
          <div className={styles.cards}>{prompts.map(([title, hint]) => <article key={title}><h3>{title}</h3><p>{hint}</p></article>)}</div>
        </>}
        {stage === 2 && <>
          <p><strong>17–26분</strong> · 동그랗게 앉아요. 다현이와 인아가 먼저 말하고, 모두 한 사람당 20초 정도로 나누고 싶은 이야기나 고민 하나를 나눠요. 패스해도 괜찮아요.</p>
          <p><strong>26–30분</strong> · 원하는 친구 2~3명이 3학년 결심 하나를 발표하고, 담벼락에 붙은 엽서 몇 장을 함께 읽어요.</p>
        </>}
        </div>
      </section>
      <section className={`${styles.paper} ${styles.wall}`} aria-labelledby="wall-heading">
        <h2 id="wall-heading">우리 반 엽서 담벼락</h2>
        <p>함께 읽어도 좋은 한 줄만 남겨요. 엽서는 이 기기의 브라우저에만 저장돼요.</p>
        <form onSubmit={postNote} className={styles.form}>
          <label>주제<select name="topic"><option>기억나는 순간</option><option>감사한 일</option><option>3학년의 결심</option><option>친구들에게 남기는 말</option></select></label>
          <label>엽서 한 줄<textarea name="note" rows={2} maxLength={240} required placeholder="이름 없이 남겨도 괜찮아요." /></label>
          <button className={styles.red}>엽서 붙이기</button>
        </form>
        <p role="status">{message}</p>
        <div className={styles.cards}>{posts.map((entry, i) => (
          <article key={i}><strong>{entry.topic}</strong><p>{entry.note}</p></article>
        ))}</div>
      </section>
      <details className={styles.paper} onToggle={(event) => {
        if (event.currentTarget.open) setShowRules(false);
      }}>
        <summary>선생님 진행 준비</summary>
        <p>전자칠판 공유 전에 마피아 4명을 정하고 같은 규칙을 쪽지로 전해 주세요. 다현이와 인아에게는 진행할 때 쓸 신호만 알려줍니다. 실제 규칙을 아래에 입력하면 현재 화면에서 투표 후 공개할 수 있어요. 입력 내용은 새로고침하면 사라집니다.</p>
        <label>공개할 비밀 규칙<textarea value={rules} onChange={(event) => setRules(event.target.value)} maxLength={1000} rows={3} placeholder="신호와 그때 해야 하는 행동을 한 줄씩 적어 주세요." /></label>
        {posts.length > 0 && <button type="button" onClick={() => {
          if (window.confirm("이 브라우저에 저장된 엽서를 모두 지울까요?")) {
            setMessage(savePosts([]) ? "담벼락을 비웠어요." : "화면을 비웠지만 브라우저 저장을 확인할 수 없어요.");
          }
        }}>이 기기의 엽서 모두 지우기</button>}
      </details>
    </div>
  );
}
