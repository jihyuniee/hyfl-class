"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import styles from "./winter.module.css";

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

type ReflectionRecord = { name: string; answers: string[] | null };
type ReflectionDatabase = { public: {
  Tables: Record<never, never>;
  Views: Record<never, never>;
  Functions: {
    year_end_reflection: { Args: Record<never, never>; Returns: ReflectionRecord | null };
    year_end_submit_reflection: { Args: { p_answers: string[] }; Returns: string[] };
  };
} };
let reflectionClient: ReturnType<typeof createClient<ReflectionDatabase>> | undefined;
function getReflectionClient() {
  reflectionClient ??= createClient<ReflectionDatabase>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { flowType: "pkce", storageKey: "hyfl-school-record-session" } },
  );
  return reflectionClient;
}

export function Reflection() {
  const [account, setAccount] = useState<"loading" | "signed-out" | "blocked" | "error" | ReflectionRecord>("loading");
  const [values, setValues] = useState(() => Array<string>(12).fill(""));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const completed = values.filter(value => value.trim()).length;

  useEffect(() => {
    let generation = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let previousUser: string | null | undefined;
    const client = getReflectionClient();
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session: Session | null) => {
      const user = session?.user.id ?? null;
      if (previousUser === user) return;
      previousUser = user;
      const attempt = ++generation;
      clearTimeout(timer);
      setValues(Array<string>(12).fill(""));
      if (!user) {
        setAccount("signed-out");
        return;
      }

      setAccount("loading");
      timer = setTimeout(async () => {
        try {
          const { data, error } = await client.rpc("year_end_reflection");
          if (attempt !== generation) return;
          if (error) {
            setAccount("error");
            return;
          }
          const record = data;
          setAccount(record ?? "blocked");
          if (record?.answers) setValues(record.answers);
        } catch {
          if (attempt === generation) setAccount("error");
        }
      }, 0);
    });

    return () => {
      generation += 1;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [reload]);

  async function login() {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await getReflectionClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("/year-end", window.location.origin).href,
          queryParams: { hd: "hyfl.hs.kr", prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setMessage("Google 로그인을 시작하지 못했어요. 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || typeof account === "string" || account.answers) return;
    const answers = values.map(value => value.trim());
    if (!answers.every(Boolean)) {
      setMessage("12칸을 모두 채워 주세요.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await getReflectionClient().rpc("year_end_submit_reflection", { p_answers: answers });
      if (error?.code === "40001") {
        setMessage("이미 제출한 회고가 있어요. 페이지를 새로 열면 제출한 내용을 확인할 수 있어요.");
      } else if (error) {
        setMessage("회고를 저장하지 못했어요. 잠시 후 다시 제출해 주세요.");
      } else {
        const saved = data;
        setAccount({ ...account, answers: saved });
        setValues(saved);
      }
    } catch {
      setMessage("회고를 저장하지 못했어요. 연결을 확인하고 다시 제출해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setMessage("");
    const { error } = await getReflectionClient().auth.signOut({ scope: "local" });
    if (error) setMessage("로그아웃하지 못했어요. 다시 시도해 주세요.");
  }

  return <section className={styles.workspace}>
    <h3>나의 회고 작성</h3>
    <p>네 주제에 세 가지씩, 총 12칸을 모두 채워 제출해요. 제출한 회고는 내 학교 계정에서 다시 볼 수 있어요.</p>
    {account === "loading" && <p role="status">회고를 불러오고 있어요.</p>}
    {account === "signed-out" && <button type="button" disabled={busy} onClick={login}>학교 Google 계정으로 로그인</button>}
    {account === "blocked" && <p>회고에 참여하려면 등록된 학생 계정으로 로그인해 주세요.</p>}
    {account === "error" && <button type="button" onClick={() => setReload(count => count + 1)}>회고를 불러오지 못했어요 · 다시 시도</button>}
    {account !== "signed-out" && account !== "loading" && <button type="button" disabled={busy} onClick={logout}>로그아웃</button>}
    {typeof account !== "string" && <form onSubmit={submit}>
      <p>{account.name} 학생</p>
      <div className={styles.cards}>{topics.map((topic, i) => <article key={topic}>
        <h3>{topic}</h3>
        {[0, 1, 2].map(j => {
          const index = i * 3 + j;
          return <label key={j}>{j + 1}번째 생각
            <input required maxLength={200} readOnly={busy || Boolean(account.answers)} value={values[index]}
              onChange={event => setValues(previous => previous.map((value, position) =>
                position === index ? event.target.value : value))} />
          </label>;
        })}
      </article>)}</div>
      {account.answers ? <p role="status">회고 12칸을 제출했어요.</p> : <>
        <p role="status">{completed} / 12칸 작성</p>
        <button type="submit" className={styles.red} disabled={busy || completed !== 12}>{busy ? "제출하는 중…" : "회고 제출하기"}</button>
      </>}
    </form>}
    {message && <p role="alert">{message}</p>}
  </section>;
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
