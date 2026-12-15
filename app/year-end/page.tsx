"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import styles from "./winter.module.css";
import { Reflection, TeacherDesk, revealKey, type Reveal } from "./Paperless";

const stages = [
  { name: "회고", time: "3–9분", title: "올해의 세 가지", art: "letters" },
  { name: "나눔", time: "9–20분", title: "동그랗게 모이기", art: "globe" },
  { name: "추리", time: "20–28분", title: "비밀 규칙 찾기", art: "gift" },
];

const prompts = [
  ["가장 기억에 남는 순간", "다시 떠올리면 웃음이 나는 장면은?"],
  ["가장 감사한 일", "고맙다고 말하고 싶은 사람이나 일이 있었나요?"],
  ["가장 힘들었던 순간", "그때 나에게 힘이 된 것은 무엇이었나요?"],
  ["3학년이 되는 내 결심", "언제, 무엇을 해 보고 싶은가요?"],
];

const snowflakes = Array.from({ length: 38 }, (_, index) => ({
  "--left": `${(index * 37) % 100}%`,
  "--size": `${3 + (index * 13) % 7}px`,
  "--duration": `${6 + (index * 7) % 10}s`,
  "--delay": `-${(index * 47) % 96 / 10}s`,
  "--drift": `${index % 2 === 0 ? 42 : -34}px`,
}) as CSSProperties);

type Post = { topic: string; note: string };

const noteDecoration: Record<string, { tone: string; sticker: string }> = {
  "기억나는 순간": { tone: "gold", sticker: "✦" },
  "감사한 일": { tone: "rose", sticker: "♥" },
  "3학년의 결심": { tone: "sage", sticker: "★" },
  "친구들에게 남기는 말": { tone: "cream", sticker: "❄" },
};

export default function YearEndPage() {
  const [stage, setStage] = useState(0);
  const [showRules, setShowRules] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [teacherMode, setTeacherMode] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setTeacherMode(new URLSearchParams(location.search).get("desk") === "1");
    function loadReveal() {
      try { setReveal(JSON.parse(localStorage.getItem(revealKey) ?? "null")); }
      catch { setReveal(null); }
    }
    const listen = (event: StorageEvent) => { if (event.key === revealKey || event.key === null) loadReveal(); };
    loadReveal();
    window.addEventListener("storage", listen);
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("hyfl-year-end-wall") ?? "[]");
      if (Array.isArray(saved)) {
        setPosts(saved.filter((item) => item && typeof item.topic === "string" && typeof item.note === "string"));
      }
    } catch {
      // The activity remains usable when browser storage is unavailable.
    }
    return () => window.removeEventListener("storage", listen);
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


  if (teacherMode) return <div className={styles.winter}><TeacherDesk /></div>;

  return (
    <div className={styles.winter}>
      <header className={styles.hero}>
        <div>
          <p className={styles.label}>2학년 2반의 크리스마스</p>
          <h1>우리 반의 겨울</h1>
          <p>비밀 규칙을 찾고, 함께 보낸 한 해를 돌아봐요.</p>
          <Link href="/year-end/play" className={styles.label} style={{ textDecoration: "underline", textUnderlineOffset: "0.25em" }}>인물 마피아 · 우리 반 어워즈</Link>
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
          <p>각 주제에서 세 가지까지 적어 봐요. 한두 가지만 적거나 건너뛰어도 괜찮아요.</p>
          <div className={styles.cards}>{prompts.map(([title, hint]) => <article key={title}><h3>{title}</h3><p>{hint}</p></article>)}</div>
          <Reflection />
        </>}
        {stage === 1 && <>
          <p>동그랗게 앉아요. 진행 학생부터 20초 정도씩 나누고 싶은 이야기 한 가지를 말해요. 패스해도 괜찮아요.</p>
          <p>이야기를 들으면서 누가 같은 신호 뒤에 같은 행동을 했는지 기억해요. 모둠이 모이면 목격담을 맞춰 봐요.</p>
        </>}
        {stage === 2 && <>
          <p>각 모둠 대표가 진행 기기에서 후보 네 명과 비밀 규칙 하나를 입력해요.</p>
          <button type="button" className={styles.red} disabled={!reveal} aria-expanded={showRules && !!reveal} aria-controls="winter-answer" onClick={() => setShowRules(!showRules)}>
            {showRules && reveal ? "정답 접기" : reveal ? "정답 열기" : "정답 공개 대기 중"}
          </button>
          <div id="winter-answer" hidden={!showRules || !reveal} className={styles.answer}>
            {reveal && <><p><strong>마피아</strong> · {reveal.mafia.join(", ")}</p><p>{reveal.rules}</p></>}
            <p>마피아 세 명 이상과 신호·행동을 함께 맞히면 추리 성공이에요.</p>
          </div>
          <p><strong>28–30분</strong> · 공유할 결심이나 엽서를 한두 개 읽고, 이후 순서를 학생들에게 넘겨요.</p>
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
        <div className={styles.pinboard} aria-label="붙인 엽서">
          {posts.length === 0 && <p className={styles.emptyBoard}>우리 반 첫 번째 엽서를 붙여 보세요.</p>}
          {posts.map((entry, index) => {
            const decoration = noteDecoration[entry.topic] ?? noteDecoration["친구들에게 남기는 말"];
            return <article key={index} className={styles.sticky} data-tone={decoration.tone}>
              <span className={styles.sticker} aria-hidden="true">{decoration.sticker}</span>
              <h3>{entry.topic}</h3>
              <p>{entry.note}</p>
            </article>;
          })}
        </div>
      </section>
      <details className={styles.paper}>
        <summary>진행용 도구</summary>
        <p>화면 공유를 끈 뒤 진행 탭을 사용하세요.</p>
        <a href="?desk=1" target="_blank" rel="noopener">진행 탭 새로 열기</a>
        {posts.length > 0 && <button type="button" onClick={() => {
          if (window.confirm("이 브라우저에 저장된 엽서를 모두 지울까요?")) {
            setMessage(savePosts([]) ? "담벼락을 비웠어요." : "화면을 비웠지만 브라우저 저장을 확인할 수 없어요.");
          }
        }}>이 기기의 엽서 모두 지우기</button>}
      </details>
    </div>
  );
}
