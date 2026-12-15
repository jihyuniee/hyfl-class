"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./winter.module.css";

const draftKey = "hyfl-winter-private-reflection";
const deskKey = "hyfl-winter-teacher-desk";
export const revealKey = "hyfl-winter-reveal";
const defaultRules = "이 장면은 저장! → 회고 화면을 가슴 쪽으로 3초 돌려요.\n이건 박수 대신. → 자기 무릎을 손가락으로 두 번 가볍게 두드려요.\n이제 내년으로! → 양손으로 작은 카메라 프레임을 2초 만들어요.";
const topics = ["기억에 남는 순간", "감사한 일", "힘들었던 순간", "3학년 결심"];

type Answer = { group: string; suspects: string[]; signal: string; action: string };
type Desk = { mafia: string[]; rules: string; answers: Answer[] };
export type Reveal = { mafia: string[]; rules: string };
const initialDesk: Desk = { mafia: [], rules: defaultRules, answers: [] };

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; }
  catch { return fallback; }
}

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function Reflection() {
  const [notes, setNotes] = useState({ values: Array<string>(12).fill(""), saved: "" });

  useEffect(() => {
    const values = read<string[]>(draftKey, []);
    if (Array.isArray(values) && values.length === 12 && values.every((v) => typeof v === "string")) {
      setNotes({ values, saved: "이 브라우저에 저장된 메모를 불러왔어요." });
    }
  }, []);

  return <details className={styles.workspace}>
    <summary>내 기기에서 회고 적기</summary>
    <p>이 기기의 브라우저에만 저장돼요. 전자칠판으로 나누고 싶은 문장은 아래 담벼락에 따로 올려요.</p>
    <div className={styles.cards}>{topics.map((topic, i) => <article key={topic}>
      <h3>{topic}</h3>
      {[0, 1, 2].map((j) => <label key={j}>{j + 1}번째 생각
        <input maxLength={200} value={notes.values[i * 3 + j]} onChange={(event) => {
          const values = notes.values.map((value, index) => index === i * 3 + j ? event.target.value : value);
          setNotes({ values, saved: write(draftKey, values) ? "이 기기에 저장했어요." : "이 기기에서 저장할 수 없어요." });
        }} />
      </label>)}
    </article>)}</div>
    <p role="status">{notes.saved}</p>
    <button type="button" onClick={() => {
      if (!window.confirm("이 기기의 개인 회고를 지울까요?")) return;
      const values = Array<string>(12).fill("");
      setNotes({ values, saved: write(draftKey, values) ? "회고를 지웠어요." : "기기 저장 상태를 확인해 주세요." });
    }}>이 기기의 회고 지우기</button>
  </details>;
}

export function TeacherDesk() {
  const [desk, setDesk] = useState(initialDesk);
  const [shown, setShown] = useState(false);
  const [role, setRole] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => { setDesk(read(deskKey, initialDesk)); }, []);

  function save(next: Desk, success: string) {
    setDesk(next);
    const saved = write(deskKey, next);
    setMessage(saved ? success : "현재 화면에는 적용했어요. 브라우저 저장은 실패했어요.");
    return saved;
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const mafia = String(data.get("mafia") ?? "").split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
    const rules = String(data.get("rules") ?? "").trim();
    if (mafia.length !== 4 || new Set(mafia).size !== 4 || !rules) {
      setMessage("서로 다른 마피아 네 명과 실제 실행할 규칙을 입력해 주세요.");
      return;
    }
    if (!write(revealKey, null)) {
      setMessage("이전 정답을 닫지 못했어요. 브라우저 저장 설정을 확인해 주세요.");
      return;
    }
    save({ ...desk, mafia, rules }, "역할을 준비했고 공개 화면의 정답을 닫았어요.");
    setShown(false);
  }

  function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const group = field("group");
    const suspects = field("suspects").split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
    const signal = field("signal");
    const action = field("action");
    if (!group || suspects.length !== 4 || new Set(suspects).size !== 4 || !signal || !action) {
      setMessage("모둠, 서로 다른 후보 네 명, 신호와 행동을 모두 확인해 주세요.");
      return;
    }
    const answers = [...desk.answers.filter((answer) => answer.group !== group), { group, suspects, signal, action }];
    if (save({ ...desk, answers }, group + " 답안을 저장했어요.")) form.reset();
  }

  if (shown) return <section className={styles.paper}>
    <h2>{role}의 비밀 역할</h2>
    <p className={styles.secret}>{desk.mafia.includes(role) ? desk.rules : "관찰자입니다. 누가 어떤 신호 뒤에 무슨 행동을 했는지 살펴보세요."}</p>
    <button className={styles.red} onClick={() => { setShown(false); setRole(""); }}>카드 닫기</button>
  </section>;

  return <section className={styles.paper}>
    <h2>진행 기기용</h2>
    <p>화면 공유를 잠시 끄고 역할과 모둠 답안을 입력하세요. 이 화면과 공개용 탭은 같은 브라우저에서 열어 두면 정답 공개가 연결돼요.</p>
    <details className={styles.workspace}>
      <summary>역할과 규칙 설정</summary>
      <form className={styles.form} key={JSON.stringify([desk.mafia, desk.rules])} onSubmit={prepare}>
        <label>마피아 네 명<textarea name="mafia" maxLength={160} defaultValue={desk.mafia.join(", ")} required placeholder="이름을 쉼표로 구분하세요." /></label>
        <label>비밀 규칙<textarea name="rules" rows={4} maxLength={800} defaultValue={desk.rules} required /></label>
        <button className={styles.red}>역할 준비하기</button>
      </form>
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        if (role.trim() && desk.mafia.length === 4) { setRole(role.trim()); setShown(true); }
        else setMessage("마피아 네 명을 먼저 준비하고 학생 이름을 입력해 주세요.");
      }}>
        <label>역할 카드를 보여줄 학생<input value={role} onChange={(event) => setRole(event.target.value)} maxLength={40} required /></label>
        <button type="submit">화면을 가리고 개인 역할 카드 열기</button>
      </form>
    </details>
    <details className={styles.workspace}>
      <summary>모둠 답안 받기 · {desk.answers.length}건</summary>
      <form className={styles.form} onSubmit={submitAnswer}>
        <label>모둠<select name="group" required defaultValue=""><option value="" disabled>모둠 선택</option>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}모둠</option>)}</select></label>
        <label>후보 이름 네 명<input name="suspects" maxLength={180} required placeholder="이름을 쉼표로 구분하세요." /></label>
        <label>비밀 신호<input name="signal" maxLength={120} required /></label>
        <label>신호 뒤 행동<input name="action" maxLength={120} required /></label>
        <button className={styles.red}>모둠 답안 저장</button>
      </form>
      <details>
        <summary>저장된 답안 보기</summary>
        {desk.answers.map((answer) => <p key={answer.group}><strong>{answer.group}</strong> · {answer.suspects.join(", ")} · {answer.signal} → {answer.action} {desk.mafia.length === 4 && <strong> ({answer.suspects.filter((name) => desk.mafia.includes(name)).length}명 일치)</strong>}</p>)}
      </details>
    </details>
    <button className={styles.red} type="button" onClick={() => {
      if (desk.mafia.length !== 4 || !desk.rules.trim()) { setMessage("먼저 역할과 규칙을 준비해 주세요."); return; }
      setMessage(write(revealKey, { mafia: desk.mafia, rules: desk.rules }) ? "공개 화면의 추리 카드에서 정답을 볼 수 있어요." : "브라우저에 정답을 전달할 수 없어요.");
    }}>답안 작성이 끝났어요 · 정답 공개</button>
    <button type="button" onClick={() => {
      if (!window.confirm("역할, 모둠 답안, 공개된 정답을 지울까요?")) return;
      if (!write(revealKey, null)) { setMessage("공개 정답을 지우지 못했어요."); return; }
      save(initialDesk, "새 활동을 준비할 수 있어요.");
    }}>진행 기록 초기화</button>
    <p role="status">{message}</p>
  </section>;
}
