"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getReflectionClient, type Postcard } from "./Paperless";
import styles from "./winter.module.css";

const decorations = {
  "기억나는 순간": { tone: "gold", sticker: "✦" },
  "감사한 일": { tone: "rose", sticker: "♥" },
  "힘들었던 순간": { tone: "cream", sticker: "✦" },
  "3학년의 결심": { tone: "sage", sticker: "★" },
  "친구들에게 남기는 말": { tone: "cream", sticker: "❄" },
};
function topicLabel(topic: string) {
  return topic === "친구들에게 남기는 말" ? "친구들에게 남기고 싶은 말" : topic;
}

const postcardTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

type Status = "loading" | "signed-out" | "blocked" | "ready" | "error";

export function PostcardWall({ guestToken }: { guestToken: string | null }) {
  const [status, setStatus] = useState<Status>("loading");
  const [posts, setPosts] = useState<Postcard[]>([]);
  const [topicFilter, setTopicFilter] = useState("");
  const [reload, setReload] = useState(0);
  const [draft, setDraft] = useState({ topic: "감사한 일", note: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const wall = useRef<HTMLElement>(null);
  const submission = useRef<{ id: string; topic: string; note: string } | null>(null);
  const pendingWrite = useRef(false);

  useEffect(() => {
    if (guestToken) wall.current?.scrollIntoView({ block: "start" });
  }, [guestToken]);

  useEffect(() => {
    const client = getReflectionClient();
    let disposed = false;
    let sequence = 0;
    let observedUser: string | null | undefined;
    let pending = false;
    let first: ReturnType<typeof setTimeout>;
    let interval: ReturnType<typeof setInterval>;
    if (guestToken) {
      setStatus("loading");
      async function refreshGuest() {
        if (pending || pendingWrite.current || document.hidden || !guestToken) return;
        pending = true;
        try {
          const { data, error } = await client.rpc("year_end_guest_wall", { p_token: guestToken });
          if (disposed || pendingWrite.current) return;
          if (error) { setStatus("error"); return; }
          setPosts(data ?? []);
          setStatus(data === null ? "blocked" : "ready");
        } catch {
          if (!disposed) setStatus("error");
        } finally { pending = false; }
      }
      void refreshGuest();
      interval = setInterval(() => void refreshGuest(), 4000);
      return () => { disposed = true; clearInterval(interval); };
    }

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user.id ?? null;
      if (observedUser === user) return;
      observedUser = user;
      clearTimeout(first);
      clearInterval(interval);
      const generation = ++sequence;
      setPosts([]);
      pending = false;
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
  }, [reload, guestToken]);

  async function submitGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = draft.note.trim();
    if (!note || !guestToken || pendingWrite.current) return;
    const previous = submission.current;
    const item = previous?.note === note && previous.topic === draft.topic
      ? previous : { id: crypto.randomUUID(), topic: draft.topic, note };
    submission.current = item;
    pendingWrite.current = true;
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await getReflectionClient().rpc("year_end_guest_wall", {
        p_token: guestToken, p_id: item.id, p_topic: item.topic, p_note: item.note,
      });
      if (error) throw error;
      if (data === null) { setStatus("blocked"); return; }
      setPosts(data);
      setTopicFilter("");
      setDraft({ ...draft, note: "" });
      submission.current = null;
      setMessage("담벼락에 엽서를 붙였어요.");
    } catch {
      setMessage("엽서를 붙이지 못했어요. 입력한 글을 그대로 두었으니 다시 시도해 주세요.");
    } finally {
      pendingWrite.current = false;
      setBusy(false);
    }
  }

  const filterTopics = Array.from(new Set([
    ...Object.keys(decorations).filter((topic) => topic !== "기억나는 순간"),
    ...posts.map((entry) => entry.topic),
    ...(topicFilter ? [topicFilter] : []),
  ]));
  const groupedPosts = new Map<string, Postcard[]>();
  for (const entry of posts) {
    if (topicFilter && entry.topic !== topicFilter) continue;
    const key = entry.group_id ?? entry.id;
    const group = groupedPosts.get(key);
    if (group) group.push(entry);
    else groupedPosts.set(key, [entry]);
  }
  const visiblePosts = [...groupedPosts.values()].map((notes) => ({
    notes: notes.sort((first, second) => (first.reflection_slot ?? 0) - (second.reflection_slot ?? 0)),
    timestamp: Math.max(...notes.map((entry) => Date.parse(entry.created_at ?? "") || 0)),
  })).sort((first, second) => second.timestamp - first.timestamp);

  return <section ref={wall} id="postcards" className={`${styles.paper} ${styles.wall}`} aria-labelledby="wall-heading">
    <h2 id="wall-heading">우리 반 엽서 담벼락</h2>
    <p>{guestToken ? "이 링크로 들어온 친구들과 함께 볼 엽서예요. 이름 없이 한 줄 남겨요." : "공유 링크에 올라온 엽서와 회고에서 공유한 문장을 모아 봐요."}</p>
    {status === "loading" && <p role="status">담벼락을 불러오고 있어요.</p>}
    {status === "signed-out" && <p>위에서 학교 Google 계정으로 로그인하면 담벼락을 볼 수 있어요.</p>}
    {status === "blocked" && <p>{guestToken ? "엽서 링크가 만료됐거나 주소가 정확하지 않아요." : "등록된 학급 계정으로 담벼락을 열 수 있어요."}</p>}
    {status === "error" && <button type="button" onClick={() => setReload((value) => value + 1)}>담벼락 다시 불러오기</button>}
    {status === "ready" && <>
      {guestToken && <form className={styles.form} onSubmit={submitGuest}>
        <label>주제<select value={draft.topic} disabled={busy} onChange={(event) => setDraft({ ...draft, topic: event.target.value })}>
          {Object.keys(decorations).filter((topic) => topic !== "기억나는 순간").map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
        </select></label>
        <label>엽서 한 줄<textarea value={draft.note} disabled={busy} required maxLength={240} rows={2}
          placeholder="함께 읽고 싶은 문장을 남겨 주세요." onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
        <button className={styles.red} disabled={busy}>{busy ? "붙이는 중…" : "엽서 붙이기"}</button>
      </form>}
      <label className={styles.wallFilter}>
        주제별로 보기
        <select value={topicFilter} onChange={(event) => setTopicFilter(event.target.value)}>
          <option value="">전체</option>
          {filterTopics.map((topic) => <option key={topic} value={topic}>{topicLabel(topic)}</option>)}
        </select>
      </label>
      <div className={styles.pinboard} aria-label="붙인 엽서">
        {posts.length === 0 && <p className={styles.emptyBoard}>우리 반 첫 번째 엽서를 붙여 보세요.</p>}
        {posts.length > 0 && visiblePosts.length === 0 && <p className={styles.emptyBoard}>이 주제에 올라온 엽서가 아직 없어요.</p>}
        {visiblePosts.map(({ notes, timestamp }) => {
          const [entry] = notes;
          const decoration = decorations[entry.topic as keyof typeof decorations] ?? decorations["친구들에게 남기는 말"];
          return <article key={entry.group_id ?? entry.id} className={styles.sticky} data-tone={decoration.tone}>
            <span className={styles.sticker} aria-hidden="true">{decoration.sticker}</span>
            <h3>{topicLabel(entry.topic)}</h3>
            {notes.length === 1 ? <p>{entry.note}</p> : <ol>
              {notes.map((note) => <li key={note.id}>{note.note}</li>)}
            </ol>}
            {(entry.author_name || timestamp !== 0) && <footer className={styles.postcardAuthor}>
              {entry.author_name && <span>{entry.author_name}</span>}
              {timestamp !== 0 && <time dateTime={new Date(timestamp).toISOString()}>{postcardTime.format(timestamp)}</time>}
            </footer>}
          </article>;
        })}
      </div>
    </>}
    <p role="status">{message}</p>
  </section>;
}
