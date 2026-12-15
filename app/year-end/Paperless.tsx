"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import styles from "./winter.module.css";

const topics = ["기억에 남는 순간", "감사한 일", "힘들었던 순간", "3학년 결심"];

export type Postcard = { id: string; topic: string; note: string };

type ReflectionRecord = { name: string; answers: string[] | null };
type ReflectionDatabase = { public: {
  Tables: Record<never, never>;
  Views: Record<never, never>;
  Functions: {
    year_end_guest_wall: { Args: { p_token: string; p_id?: string; p_topic?: string; p_note?: string }; Returns: Postcard[] | null };
    year_end_postcards: { Args: Record<never, never>; Returns: Postcard[] | null };
    year_end_save_and_share: { Args: { p_answers: string[]; p_shared: number[] }; Returns: string[] };
    year_end_reflection: { Args: Record<never, never>; Returns: ReflectionRecord | null };
  };
} };
let reflectionClient: ReturnType<typeof createClient<ReflectionDatabase>> | undefined;
export function getReflectionClient() {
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
  const [selected, setSelected] = useState<number[]>([]);
  const [legacy, setLegacy] = useState<string[] | null>(null);
  const completed = values.filter(value => value.trim()).length;

  useEffect(() => {
    try {
      const draft: unknown = JSON.parse(localStorage.getItem("hyfl-winter-private-reflection") ?? "null");
      if (Array.isArray(draft) && draft.length === 12 && draft.every((value) => typeof value === "string") && draft.some((value) => value.trim())) {
        setLegacy(draft.map((value) => value.slice(0, 200)));
      }
    } catch {
      // A previous browser draft may be unavailable.
    }
  }, []);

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
      setSelected([]);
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
    if (busy || typeof account === "string" || (account.answers && selected.length === 0)) return;
    const answers = values.map(value => value.trim());
    if (!answers.every(Boolean)) {
      setMessage("12칸을 모두 채워 주세요.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await getReflectionClient().rpc("year_end_save_and_share", { p_answers: answers, p_shared: selected });
      if (error?.code === "40001") {
        setMessage("이미 제출한 회고가 있어요. 페이지를 새로 열면 제출한 내용을 확인할 수 있어요.");
      } else if (error) {
        setMessage("회고를 저장하지 못했어요. 잠시 후 다시 제출해 주세요.");
      } else {
        const saved = data;
        setAccount({ ...account, answers: saved });
        setValues(saved);
        setSelected([]);
        if (selected.length > 0) setMessage("선택한 문장을 우리 반 담벼락에 붙였어요.");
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
    <h3>회고를 적고, 함께 읽을 문장을 골라요</h3>
    <p>12칸의 회고는 내 학교 계정에 저장돼요. 담벼락에 붙이고 싶은 문장에만 체크해 주세요.</p>
    {account === "loading" && <p role="status">회고를 불러오고 있어요.</p>}
    {account === "signed-out" && <button type="button" disabled={busy} onClick={login}>학교 Google 계정으로 로그인</button>}
    {account === "blocked" && <p>회고에 참여하려면 등록된 학생 계정으로 로그인해 주세요.</p>}
    {account === "error" && <button type="button" onClick={() => setReload(count => count + 1)}>회고를 불러오지 못했어요 · 다시 시도</button>}
    {account !== "signed-out" && account !== "loading" && <button type="button" disabled={busy} onClick={logout}>로그아웃</button>}
    {typeof account !== "string" && <form onSubmit={submit}>
      <p>{account.name} 학생</p>
      {legacy && !account.answers && values.every((value) => !value) &&
        <button type="button" onClick={() => setValues(legacy)}>이 기기에 써 둔 내 회고 가져오기</button>}
      <div className={styles.cards}>{topics.map((topic, i) => <article key={topic}>
        <h3>{topic}</h3>
        {[0, 1, 2].map(j => {
          const index = i * 3 + j;
          return <div key={j}>
            <label>{j + 1}번째 생각
              <input required maxLength={200} readOnly={busy || Boolean(account.answers)} value={values[index]}
                onChange={event => setValues(previous => previous.map((value, position) =>
                  position === index ? event.target.value : value))} />
            </label>
            <label className={styles.shareChoice}>
              <input type="checkbox" disabled={busy} checked={selected.includes(index)}
                onChange={event => setSelected(event.target.checked ? [...selected, index] : selected.filter((item) => item !== index))} />
              담벼락에 붙이기
            </label>
          </div>;
        })}
      </article>)}</div>
      <p role="status">{account.answers ? "회고 12칸을 데이터베이스에 저장했어요." : `${completed} / 12칸 작성`} · 엽서 {selected.length}개 선택</p>
      <button type="submit" className={styles.red} disabled={busy || completed !== 12 || (Boolean(account.answers) && !selected.length)}>
        {busy ? "저장하는 중…" : account.answers ? "선택한 문장 붙이기" : selected.length ? "회고 저장하고 선택한 문장 붙이기" : "회고 저장하기"}
      </button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
