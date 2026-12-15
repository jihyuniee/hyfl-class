"use client";

import { useEffect, useState } from "react";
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
  const [reload, setReload] = useState(0);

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
  }, [reload]);

  return <section id="postcards" className={`${styles.paper} ${styles.wall}`} aria-labelledby="wall-heading">
    <h2 id="wall-heading">우리 반 엽서 담벼락</h2>
    <p>회고에서 고른 문장이 여기에 붙어요. 우리 반 친구들과 선생님이 같은 담벼락을 봐요.</p>
    {status === "loading" && <p role="status">담벼락을 불러오고 있어요.</p>}
    {status === "signed-out" && <p>위에서 학교 Google 계정으로 로그인하면 담벼락을 볼 수 있어요.</p>}
    {status === "blocked" && <p>등록된 학급 계정으로 담벼락을 열 수 있어요.</p>}
    {status === "error" && <button type="button" onClick={() => setReload((value) => value + 1)}>담벼락 다시 불러오기</button>}
    {status === "ready" && <>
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
  </section>;
}
