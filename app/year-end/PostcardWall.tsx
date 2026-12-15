"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getReflectionClient, type Postcard } from "./Paperless";
import styles from "./winter.module.css";

const decorations = {
  "기억나는 순간": { tone: "gold", sticker: "✦" },
  "감사한 일": { tone: "rose", sticker: "♥" },
  "3학년의 결심": { tone: "sage", sticker: "★" },
  "친구들에게 남기는 말": { tone: "cream", sticker: "❄" },
};
type Status = "loading" | "signed-out" | "blocked" | "ready" | "error";

export function PostcardWall() {
  const [status, setStatus] = useState<Status>("loading");
  const [posts, setPosts] = useState<Postcard[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [oldPosts, setOldPosts] = useState<Pick<Postcard, "topic" | "note">[]>([]);
  const [draft, setDraft] = useState({ topic: "기억나는 순간", note: "" });
  const currentUser = useRef<string | null>(null);
  const attempt = useRef<{ id: string; topic: string; note: string; user: string } | null>(null);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("hyfl-year-end-wall") ?? "[]");
      if (Array.isArray(saved)) setOldPosts(saved.filter((item) => item && typeof item.topic === "string" && typeof item.note === "string"));
    } catch {
      // Previous-device posts may be unavailable.
    }
  }, []);

  useEffect(() => {
    const client = getReflectionClient();
    let disposed = false;
    let sequence = 0;
    let observedUser: string | null | undefined;
    let pending = false;
    let first: ReturnType<typeof setTimeout>;
    let interval: ReturnType<typeof setInterval>;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user.id ?? null;
      if (observedUser === user) return;
      observedUser = user;
      clearTimeout(first);
      clearInterval(interval);
      const generation = ++sequence;
      if (currentUser.current !== user) {
        setPosts([]);
        setDraft({ topic: "기억나는 순간", note: "" });
        setMessage("");
        attempt.current = null;
      }
      pending = false;
      currentUser.current = user;
      setBusy(false);
      if (!user) { setStatus("signed-out"); return; }
      setStatus("loading");

      async function refresh() {
        if (pending || document.hidden) return;
        pending = true;
        try {
          const { data, error } = await client.rpc("year_end_postcards");
          if (disposed || generation !== sequence) return;
          if (error) { setStatus("error"); return; }
          setPosts(data ?? []);
          setStatus(data === null ? "blocked" : "ready");
        } catch {
          if (!disposed && generation === sequence) setStatus("error");
        } finally {
          if (generation === sequence) pending = false;
        }
      }
      first = setTimeout(() => void refresh(), 0);
      interval = setInterval(() => void refresh(), 4000);
    });
    return () => {
      disposed = true;
      clearTimeout(first);
      clearInterval(interval);
      subscription.unsubscribe();
    };
  }, [reload]);

  async function login() {
    setBusy(true);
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
      setMessage("로그인을 시작하지 못했어요. 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = draft.note.trim();
    const user = currentUser.current;
    if (!note || !user || busy || status !== "ready") return;
    const previous = attempt.current;
    const request = previous?.user === user && previous.note === note && previous.topic === draft.topic
      ? previous : { id: crypto.randomUUID(), topic: draft.topic, note, user };
    attempt.current = request;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await getReflectionClient().rpc("year_end_add_postcard", {
        p_id: request.id, p_topic: request.topic, p_note: request.note,
      });
      if (error) throw error;
      if (currentUser.current !== user) return;
      attempt.current = null;
      setDraft({ topic: draft.topic, note: "" });
      setPosts((existing) => existing.some((item) => item.id === request.id) ? existing
        : [{ id: request.id, topic: request.topic, note: request.note }, ...existing]);
      setMessage("우리 반 담벼락에 엽서를 붙였어요.");
    } catch {
      if (currentUser.current === user) setMessage("엽서를 저장하지 못했어요. 글을 유지했으니 다시 눌러 주세요.");
    } finally {
      if (currentUser.current === user) setBusy(false);
    }
  }

  return <section id="postcards" className={`${styles.paper} ${styles.wall}`} aria-labelledby="wall-heading">
    <h2 id="wall-heading">우리 반 엽서 담벼락</h2>
    <p>함께 읽고 싶은 엽서를 올려요. 학교 계정으로 로그인한 우리 반 친구들과 교사가 각자 기기에서 같은 담벼락을 볼 수 있어요.</p>
    {status === "loading" && <p role="status">담벼락을 불러오고 있어요.</p>}
    {status === "signed-out" && <button type="button" className={styles.red} disabled={busy} onClick={login}>학교 Google 계정으로 로그인</button>}
    {status === "blocked" && <p>등록된 학급 계정으로 담벼락을 열 수 있어요.</p>}
    {status === "error" && <button type="button" onClick={() => setReload((value) => value + 1)}>담벼락 다시 불러오기</button>}
    {status === "ready" && <>
      <form onSubmit={publish} className={styles.form}>
        <label>주제<select disabled={busy} value={draft.topic} onChange={(event) => setDraft({ ...draft, topic: event.target.value })}>
          {Object.keys(decorations).map((topic) => <option key={topic}>{topic}</option>)}
        </select></label>
        <label>엽서 내용<textarea rows={2} maxLength={240} required disabled={busy} value={draft.note}
          onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="이름 없이 남겨도 괜찮아요." /></label>
        <button className={styles.red} disabled={busy}>{busy ? "붙이는 중…" : "엽서 붙이기"}</button>
      </form>
      {oldPosts.length > 0 && <details className={styles.workspace}>
        <summary>이 기기에 남아 있는 이전 엽서</summary>
        <p>공유할 엽서만 작성 칸으로 가져와서 붙여 주세요.</p>
        {oldPosts.map((item, index) => <p key={index}>
          <button type="button" disabled={busy} onClick={() => {
            if (draft.note.trim() && !window.confirm("작성 중인 엽서를 이 내용으로 바꿀까요?")) return;
            setDraft({ topic: Object.hasOwn(decorations, item.topic) ? item.topic : "친구들에게 남기는 말", note: item.note.slice(0, 240) });
          }}>가져오기</button> {item.note}
        </p>)}
      </details>}
      <div className={styles.pinboard} aria-label="붙인 엽서">
        {posts.length === 0 && <p className={styles.emptyBoard}>우리 반 첫 번째 엽서를 붙여 보세요.</p>}
        {posts.map((entry) => {
          const decoration = decorations[entry.topic as keyof typeof decorations] ?? decorations["친구들에게 남기는 말"];
          return <article key={entry.id} className={styles.sticky} data-tone={decoration.tone}>
            <span className={styles.sticker} aria-hidden="true">{decoration.sticker}</span>
            <h3>{entry.topic}</h3><p>{entry.note}</p>
          </article>;
        })}
      </div>
    </>}
    <p role="status">{message}</p>
  </section>;
}
