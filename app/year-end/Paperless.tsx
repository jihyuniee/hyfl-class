"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import styles from "./winter.module.css";

const topics = [
  { title: "감사한 일", slots: [3, 4, 5] },
  { title: "힘들었던 순간", slots: [6, 7, 8] },
  { title: "3학년 결심", slots: [9, 10, 11] },
  { title: "친구들에게 남기고 싶은 말", slots: [12] },
];

export type Postcard = { id: string; topic: string; note: string; group_id?: string | null; reflection_slot?: number | null; created_at?: string | null; author_name?: string | null };

type ReflectionRecord = { name: string; answers: string[] | null; shared: number[] };
type ReflectionDatabase = { public: {
  Tables: Record<never, never>;
  Views: Record<never, never>;
  Functions: {
    year_end_guest_wall: { Args: { p_token: string; p_id?: string; p_topic?: string; p_note?: string }; Returns: Postcard[] | null };
    year_end_postcards: { Args: Record<never, never>; Returns: Postcard[] | null };
    year_end_update_named_reflection: { Args: { p_answers: string[]; p_shared: number[] }; Returns: ReflectionRecord };
    year_end_reflection_editor: { Args: Record<never, never>; Returns: ReflectionRecord | null };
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
  const [values, setValues] = useState(() => Array<string>(10).fill(""));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [legacy, setLegacy] = useState<string[] | null>(null);
  const completed = values.filter(value => value.trim()).length;
  const hasEmptyShare = selected.some((slot) => !values[slot - 3]?.trim());
  const hasChanges = typeof account !== "string" && (
    values.some((value, index) => value.trim() !== (account.answers?.[index + 3] ?? "")) ||
    selected.length !== account.shared.length ||
    selected.some((slot) => !account.shared.includes(slot))
  );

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
      setValues(Array<string>(10).fill(""));
      setSelected([]);
      if (!user) {
        setAccount("signed-out");
        return;
      }

      setAccount("loading");
      timer = setTimeout(async () => {
        try {
          const { data, error } = await client.rpc("year_end_reflection_editor");
          if (attempt !== generation) return;
          if (error) {
            setAccount("error");
            return;
          }
          const record = data;
          setAccount(record ?? "blocked");
          if (record?.answers) setValues(Array.from({ length: 10 }, (_, index) => record.answers?.[index + 3] ?? ""));
          setSelected(record?.shared ?? []);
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
    if (busy || typeof account === "string" || !hasChanges) return;
    const answers = values.map(value => value.trim());
    if (!answers.some(Boolean) || hasEmptyShare) {
      setMessage("작성한 내용이 있어야 저장할 수 있어요. 담벼락에는 내용이 있는 칸만 선택해 주세요.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await getReflectionClient().rpc("year_end_update_named_reflection", { p_answers: answers, p_shared: selected });
      if (error?.code === "40001") {
        setMessage("이미 제출한 회고가 있어요. 페이지를 새로 열면 제출한 내용을 확인할 수 있어요.");
      } else if (error) {
        setMessage("회고를 저장하지 못했어요. 잠시 후 다시 제출해 주세요.");
      } else {
        setAccount(data);
        setValues(answers);
        setSelected(data.shared);
        setMessage("회고와 담벼락을 업데이트했어요.");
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
    <p>작성한 칸만 먼저 저장할 수 있어요. 담벼락에 붙일 문장을 체크하고 저장하면 학급 담벼락에 등록된 이름과 함께 보여요. 공개한 문장을 수정하면 엽서도 바뀌고, 체크를 풀고 저장하면 담벼락에서 내려가요.</p>
    {account === "loading" && <p role="status">회고를 불러오고 있어요.</p>}
    {account === "signed-out" && <button type="button" disabled={busy} onClick={login}>학교 Google 계정으로 로그인</button>}
    {account === "blocked" && <p>회고에 참여하려면 등록된 학교 계정으로 로그인해 주세요.</p>}
    {account === "error" && <button type="button" onClick={() => setReload(count => count + 1)}>회고를 불러오지 못했어요 · 다시 시도</button>}
    {account !== "signed-out" && account !== "loading" && <button type="button" disabled={busy} onClick={logout}>로그아웃</button>}
    {typeof account !== "string" && <form onSubmit={submit}>
      <p>{account.name} 님</p>
      {legacy && !account.answers && values.every((value) => !value) &&
        <button type="button" onClick={() => setValues([...legacy.slice(3, 12), ""])}>이 기기에 써 둔 내 회고 가져오기</button>}
      {account.answers?.slice(0, 3).some(Boolean) && <details>
        <summary>예전에 저장한 기억에 남는 순간 보기</summary>
        <ul>{account.answers.slice(0, 3).filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}</ul>
      </details>}
      <div className={styles.cards}>{topics.map((topic) => <article key={topic.title}>
        <h3>{topic.title}</h3>
        {topic.slots.map((slot, j) => {
          const index = slot - 3;
          return <div key={j}>
            <label>{topic.slots.length === 1 ? "한 문장" : `${j + 1}번째 생각`}
              <input maxLength={200} readOnly={busy} value={values[index]}
                onChange={event => setValues(previous => previous.map((value, position) =>
                  position === index ? event.target.value : value))} />
            </label>
            <label className={styles.shareChoice}>
              <input type="checkbox" disabled={busy || (!values[index].trim() && !selected.includes(slot))} checked={selected.includes(slot)}
                onChange={event => setSelected(event.target.checked ? [...selected, slot] : selected.filter((item) => item !== slot))} />
              {account.shared.includes(slot) ? "담벼락에 붙어 있어요" : "담벼락에 붙이기"}
            </label>
          </div>;
        })}
      </article>)}</div>
      <p role="status">{`${completed} / 10칸 작성`} · 엽서 {selected.length}개 선택{hasEmptyShare ? " · 내용이 비어 있는 엽서는 체크를 풀어 주세요." : hasChanges ? " · 저장할 변경 사항이 있어요." : ""}</p>
      <button type="submit" className={styles.red} disabled={busy || !hasChanges || completed === 0 || hasEmptyShare}>
        {busy ? "저장하는 중…" : account.answers ? "수정 저장하기" : selected.length ? "회고 저장하고 선택한 문장 붙이기" : "회고 저장하기"}
      </button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
