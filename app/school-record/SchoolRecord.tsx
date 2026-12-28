"use client";

import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  careerByteGuide, countCareerBytes, legacyScienceCareerIndex, scienceAutonomousIndex, referenceCategory,
  activityOptions, form, priorityMarkers, readPriority, submissionIssue, summaryFields, textFields, writePriority,
  type ActivityField, type Answers, type TextField,
} from "./form";
import { TeacherReport, formatDate } from "./TeacherReport";
import styles from "./school-record.module.css";

const route = "/school-record";
type Database = { public: {
  Tables: Record<never, never>;
  Views: Record<never, never>;
  Functions: {
    school_record_workspace: { Args: Record<never, never>; Returns: Student | Teacher | null };
    school_record_activity_references: { Args: Record<never, never>; Returns: ActivityReference[] };
    school_record_save_activity_supplement: { Args: { p_activity: string; p_supplement: string; p_revision: number }; Returns: SavedSupplement };
    school_record_set_request_reviewed: {
      Args: { p_student_number: string; p_activity: string; p_revision: number; p_reviewed: boolean };
      Returns: boolean;
    };
    school_record_class_activity_supplements: { Args: Record<never, never>; Returns: ClassSupplement[] };
    school_record_save: { Args: { p_answers: Answers; p_revision: number; p_submit: boolean }; Returns: Saved };
  };
} };
let authClient: ReturnType<typeof createClient<Database>> | undefined;

function getClient() {
  authClient ??= createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { flowType: "pkce", storageKey: "hyfl-school-record-session" } },
  );
  return authClient;
}

type SavedSupplement = { supplement: string; revision: number };
type ActivityReference = SavedSupplement & { activity: string; body: string };
export type ClassSupplement = { student_number: string; activity: string; supplement: string; revision: number; reviewed: boolean };
type Saved = { answers: Answers; revision: number; updated_at: string; submitted_at: string | null };
type Student = {
  role: "student"; name: string; class_id: string; student_number: string; response: Saved | null; is_test?: boolean;
};
export type ReportRow = {
  student_number: string; name: string; status: "missing" | "draft" | "submitted";
  updated_at: string | null; submitted_at: string | null; answers: Answers | null; is_test?: boolean;
  supplements?: ClassSupplement[];
};
export type Teacher = { role: "teacher"; name: string; class_id: string; students: ReportRow[]; supplementsUnavailable?: boolean };

type Account =
  | { kind: "loading" | "signed-out" | "blocked" | "error" }
  | { kind: "ready"; workspace: Student | Teacher; user: string };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} className={styles.section}><h2>{title}</h2><div className={styles.sectionBody}>{children}</div></section>;
}

function Checklist({ field, columns, answers, onChange, hidden = [] }: {
  field: ActivityField; columns: ReadonlyArray<readonly string[]>;
  answers: Answers; onChange: (key: ActivityField, values: number[]) => void; hidden?: number[];
}) {
  const selected = answers[field] ?? [];
  return (
    <fieldset className={styles.checklist}>
      <legend>참여 활동</legend>
      <div className={styles.checkColumns}>
        {columns.map((choices, column) => {
          const offset = columns.slice(0, column).reduce((sum, items) => sum + items.length, 0);
          return <div key={choices[0]}>{choices.map((label, index) => {
            const value = offset + index;
            const checked = selected.includes(value);
            if (hidden.includes(value) && !checked) return null;
            return (
              <label key={label} className={styles.checkOption}>
                <input type="checkbox" checked={checked} onChange={() => onChange(field,
                  checked ? selected.filter(item => item !== value) : [...selected, value].sort((a, b) => a - b),
                )} />
                <span>{label}</span>
              </label>
            );
          })}</div>;
        })}
      </div>
    </fieldset>
  );
}

const reviewDeadline = Date.parse("2026-12-29T00:00:00+09:00");
const reviewActivities = new Set(["고전기반현대사회연구","역사네컷","담임 작성본 · 자율·자치활동","담임 작성본 · 진로활동"]);

function ReferenceCard({ reference, review = false }: { reference: ActivityReference; review?: boolean }) {
  const [saved, setSaved] = useState<SavedSupplement>(reference);
  const [draft, setDraft] = useState(reference.supplement);
  const [pending, setPending] = useState(false);
  const [closed, setClosed] = useState(() => Date.now() >= reviewDeadline);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!review || closed) return;
    const timer = window.setTimeout(() => setClosed(true), Math.max(0, reviewDeadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [review, closed]);

  async function saveReview() {
    if (pending) return;
    setPending(true);
    setMessage("");
    try {
      const { data, error } = await getClient().rpc("school_record_save_activity_supplement", {
        p_activity: reference.activity,
        p_supplement: draft,
        p_revision: saved.revision,
      });
      if (error) {
        if (error.message === "school_record_review_closed") {
          setClosed(true);
          setMessage("수정 요청 접수가 마감되었습니다.");
        } else {
          setMessage(error.code === "40001"
            ? "다른 창에서 내용이 바뀌었습니다. 작성한 내용을 복사한 뒤 새로고침하세요."
            : "저장하지 못했습니다. 다시 시도하세요.");
        }
        return;
      }
      setSaved(data);
      setDraft(data.supplement);
      setMessage("수정 요청을 저장했습니다.");
    } catch {
      setMessage("저장하지 못했습니다. 다시 시도하세요.");
    } finally {
      setPending(false);
    }
  }
  return (
    <article className={styles.activityReference}>
      <h3>{reference.activity.replace(/^담임 작성본 · /, "")}</h3>
      <div style={review ? { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))", gap: "1rem" } : undefined}>
        <p className={styles.referenceBody}>{reference.body}</p>
        {review && !closed ? (
          <div className={styles.answer}>
            <label className={styles.answer}>
              <span>추가하거나 고칠 내용</span>
              <textarea rows={4} maxLength={2000} value={draft} disabled={pending} onChange={event => {
                setDraft(event.target.value);
                setMessage("");
              }} />
            </label>
            <button type="button" className={styles.secondary} disabled={pending || draft.trim() === saved.supplement} onClick={() => void saveReview()}>
              {pending ? "저장 중…" : "수정 요청 저장"}
            </button>
          </div>
        ) : saved.supplement.trim() && (
          <div className={styles.answer}>
            <strong>{review ? "저장한 수정 요청" : "이전에 저장한 활동별 내용"}</strong>
            <p className={styles.referenceBody}>{saved.supplement}</p>
          </div>
        )}
      </div>
      {message && <p role="status">{message}</p>}
    </article>
  );
}

function StudentReferences({ classId }: { classId: string }) {
  const [references, setReferences] = useState<ActivityReference[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data, error } = await getClient().rpc("school_record_activity_references");
        if (error) throw error;
        if (active) setReferences(data);
      } catch {
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  const review = classId === "2026 2학년 2반";
  const reviewItems = review ? references?.filter(item => reviewActivities.has(item.activity)) ?? [] : [];

  return (
    <Section id="activity-references" title="내 활동 참고자료">
      {failed ? (
        <div>
          <p role="alert">참고자료를 불러오지 못했습니다.</p>
          <button type="button" className={styles.secondary} onClick={() => {
            setFailed(false);
            setAttempt(previous => previous + 1);
          }}>다시 불러오기</button>
        </div>
      ) : references === null ? <p role="status">참고자료를 불러오는 중입니다.</p>
        : references.length === 0 ? <p>등록된 참고자료가 없습니다.</p>
        : <>
          <p>아래 내용은 담임 선생님이 제공한 본인의 활동 참고자료입니다. 모든 활동을 작성할 필요는 없어요. 아래 자율·진로 항목에서 기재를 희망하는 활동만 직접 선택하고, 선택한 활동의 참고자료를 활용해 작성하세요.</p>
          {reviewItems.length > 0 && (
            <div className={styles.referenceGroup}>
              <h3>자율·진로 기록 확인</h3>
              <p>본인 기록을 읽고 추가하거나 고칠 내용이 있으면 12월 28일 밤 11시 59분까지 글 옆에 적고 저장하세요. 수정 요청이 없으면 현재 문안으로 마무리합니다.</p>
              {reviewItems.map(item => <ReferenceCard key={item.activity} reference={item} review />)}
            </div>
          )}
          {(["autonomous", "career", "unclassified"] as const).map(category => {
            const items = references.filter(reference => (!review || !reviewActivities.has(reference.activity)) && referenceCategory(reference.activity) === category);
            if (category === "unclassified" && !items.length) return null;
            return <div key={category} className={styles.referenceGroup}>
              <h3>{category === "autonomous" ? "자율활동 참고자료" : category === "career" ? "진로활동 참고자료" : "분류 확인이 필요한 참고자료"}</h3>
              {category === "unclassified" && <p>학교 프로그램명과 정확히 일치하는 항목이 없으므로 기재 전 담임 선생님께 확인하세요.</p>}
              {items.length ? items.map(reference => <ReferenceCard key={reference.activity} reference={reference} />) : <p>등록된 참고자료가 없습니다. 실제로 참여한 활동은 아래에서 직접 선택해 작성할 수 있어요.</p>}
            </div>;
          })}
        </>}
    </Section>
  );
}

function StudentForm({ student }: { student: Student }) {
  const [saved, setSaved] = useState(student.response);
  const [answers, setAnswers] = useState<Answers>(student.response?.answers ?? {});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const saving = useRef(false);
  const submitted = Boolean(saved?.submitted_at);
  const dirty = JSON.stringify(answers) !== JSON.stringify(saved?.answers ?? {});
  const hadLegacyScience = Boolean(student.response?.answers.careerActivities?.includes(legacyScienceCareerIndex));
  const hasLegacyScience = Boolean(answers.careerActivities?.includes(legacyScienceCareerIndex));
  const priorities = readPriority(answers.priority);
  const selectedActivities = activityOptions.autonomousActivities.filter((_, index) => answers.autonomousActivities?.includes(index));
  const sections = ["autonomous", "career", "summary", "other"] as const;

  useEffect(() => {
    if (!dirty || submitted) return;
    const handleUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [dirty, submitted]);

  function field(key: TextField, rows = 2) {
    const value = answers[key] ?? "";
    const careerBytes = key === "career" ? countCareerBytes(value) : null;
    const excess = careerBytes === null ? 0 : careerBytes - careerByteGuide;
    return (
      <label className={styles.answer}>
        <span>{textFields[key]}</span>
        <textarea rows={rows} value={value} onChange={event => {
          const nextValue = event.target.value;
          setAnswers(previous => ({ ...previous, [key]: nextValue }));
        }} />
        {careerBytes !== null && (
          <small className={excess > 0 ? styles.error : undefined}>
            {careerBytes.toLocaleString("ko-KR")} / {careerByteGuide.toLocaleString("ko-KR")}바이트
            {excess > 0 && ` · ${excess.toLocaleString("ko-KR")}바이트 초과`}
          </small>
        )}
      </label>
    );
  }

  async function save(submit: boolean) {
    if (saving.current || submitted) return;
    if (submit) {
      const issue = submissionIssue(answers);
      if (issue) { setError(issue); setConfirmSubmit(false); return; }
    }

    saving.current = true;
    setPending(true);
    setMessage("");
    setError("");
    try {
      const result = await getClient().rpc("school_record_save", {
        p_answers: answers, p_revision: saved?.revision ?? 0, p_submit: submit,
      });
      if (result.error) {
        const conflict = result.error.code === "40001";
        setError(conflict
          ? "다른 창에서 기록이 저장되었거나 제출되었습니다. 지금 작성한 내용을 복사해 둔 뒤 새로고침하세요."
          : "저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.");
        return;
      }
      const next = result.data;
      setSaved(next);
      setAnswers(next.answers);
      setMessage(submit ? "제출했습니다." : "임시저장했습니다.");
    } catch {
      setError("저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.");
    } finally {
      saving.current = false;
      setPending(false);
      setConfirmSubmit(false);
    }
  }

  function choose(field: ActivityField, selected: number[]) {
    setAnswers(previous => {
      const next = { ...previous, [field]: selected };
      if (field !== "autonomousActivities" || !previous.priority) return next;
      const ranked = readPriority(previous.priority);
      if (ranked) {
        const eligible = selected.map(index => activityOptions.autonomousActivities[index]);
        next.priority = writePriority(ranked.filter(name => eligible.some(value => value === name)));
      }
      return next;
    });
  }

  return (
    <form onSubmit={event => {
      event.preventDefault();
      const issue = submissionIssue(answers);
      setMessage("");
      setError(issue ?? "");
      if (!issue && !submitted && !pending) setConfirmSubmit(true);
    }}>
      <div className={styles.identity}><span>학번 <strong>{student.student_number}</strong></span><span>이름 <strong>{student.name}</strong></span></div>
      <nav className={styles.formNav} aria-label="작성 항목 바로가기">
        {!student.is_test && <a href="#activity-references">내 활동 참고자료</a>}
        {sections.map((id, index) => <a key={id} href={`#${id}`}>{form.sections[index]}</a>)}
      </nav>
      {!student.is_test && <StudentReferences classId={student.class_id} />}
      <fieldset className={styles.formFields} disabled={pending || submitted || confirmSubmit}>
        <legend>항목 및 내용</legend>
        <Section id="autonomous" title={form.sections[0]}>
          <Checklist field="autonomousActivities" columns={form.autonomousColumns} answers={answers} onChange={choose} hidden={hasLegacyScience ? [scienceAutonomousIndex] : []} />
          {priorities ? (
            <fieldset className={styles.checklist}>
              <legend>기재 희망 순서</legend>
              <p>{form.autonomousPrompts[0]} 체크한 활동만 선택할 수 있어요.</p>
              <div className={styles.priorityGrid}>
                {priorities.map((name, index) => (
                  <label key={priorityMarkers[index]} className={styles.answer}>
                    <span>{index + 1}순위</span>
                    <select value={name} disabled={!name && (!selectedActivities.length || (index > 0 && !priorities[index - 1]))} onChange={event => {
                      const next = [...priorities];
                      if (event.target.value) next[index] = event.target.value;
                      else next.splice(index, 1);
                      setAnswers(previous => ({ ...previous, priority: writePriority(next) }));
                    }}>
                      <option value="">{selectedActivities.length ? "선택 안 함" : "활동을 먼저 체크하세요"}</option>
                      {name && !selectedActivities.some(activity => activity === name) && <option value={name}>{name}</option>}
                      {selectedActivities.filter(activity => activity === name || !priorities.includes(activity))
                        .map(activity => <option key={activity} value={activity}>{activity}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : field("priority", 3)}
          <p>선택한 활동만 작성하세요. 위 참고자료의 활동명과 실제 날짜를 확인하고 “활동명(기간)에 참여하여”로 시작해 본인의 역할, 구체적으로 한 일, 배운 점을 이어서 적으세요. 선택하지 않은 활동은 작성하지 않아도 됩니다.</p>
          {field("autonomous", 6)}
        </Section>
        <Section id="career" title={form.sections[1]}>
          <p>{form.careerPrompts[0]} 선택하지 않은 활동은 작성하지 않아도 됩니다.</p>
          {hadLegacyScience && <p>기존에 진로에서 선택한 과학적 문제해결 서바이벌은 저장된 선택을 그대로 유지합니다. 새로 선택하는 경우 학교 안내에 따라 자율활동에서 선택하세요.</p>}
          <Checklist field="careerActivities" columns={form.careerColumns} answers={answers} onChange={choose} hidden={hadLegacyScience && !answers.autonomousActivities?.includes(scienceAutonomousIndex) ? [] : [legacyScienceCareerIndex]} />
          <p>선택한 활동의 실제 날짜와 내용을 참고해 “활동명(기간)에 참여하여”로 시작하고 본인의 구체적인 경험을 적으세요. 날짜가 자료에 없으면 실제 참여 기간을 확인해 작성하세요.</p>
          <p>진로활동 전체 분량은 1,500바이트 이내를 권장합니다. 초과해도 작성, 임시저장, 제출할 수 있습니다.</p>
          {field("career", 5)}
        </Section>
        <Section id="summary" title={form.sections[2]}>
          {field("role")}
          <h3>{form.summary[1]}</h3>
          {summaryFields.slice(1).map(key => <div key={key}>{field(key, 3)}</div>)}
        </Section>
        <Section id="other" title={form.sections[3]}>
          <h3>{form.other[0]}</h3>
          {field("selfPraise", 5)}
          <h3>{form.other[2]}</h3>
          <p>{form.other[3]}</p>
          {field("gratitude", 5)}
          {field("roleModel", 5)}
        </Section>
      </fieldset>
      <div className={submitted ? styles.actions : `${styles.actions} ${styles.saveBar}`}>
        <p role="status">{pending ? "저장 중…" : dirty ? "저장되지 않은 변경 사항이 있습니다." : (message || (submitted ? `제출 완료 · ${formatDate(saved?.submitted_at)}` : saved ? `임시저장 · ${formatDate(saved.updated_at)}` : "작성 중에도 임시저장할 수 있어요."))}</p>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {confirmSubmit ? (
          <div className={styles.confirm}>
            <p>제출 후에는 수정할 수 없습니다. 제출할까요?</p>
            <button type="button" className={styles.secondary} disabled={pending} onClick={() => setConfirmSubmit(false)}>계속 작성</button>
            <button type="button" disabled={pending} onClick={() => void save(true)}>최종 제출</button>
          </div>
        ) : !submitted && (
          <div className={styles.buttonRow}>
            <button type="button" className={styles.secondary} disabled={pending} onClick={() => void save(false)}>임시저장</button>
            <button type="submit" disabled={pending}>제출</button>
          </div>
        )}
      </div>
    </form>
  );
}

export default function SchoolRecord() {
  const [account, setAccount] = useState<Account>({ kind: "loading" });
  const [notice, setNotice] = useState("");
  const [startingLogin, setStartingLogin] = useState(false);
  const [reload, setReload] = useState(0);
  const [showTests, setShowTests] = useState(false);

  useEffect(() => {
    const client = getClient();
    const url = new URL(window.location.href);
    if (url.searchParams.has("error") || url.searchParams.has("error_description")) {
      setNotice("Google 로그인을 완료하지 못했습니다. 학교 계정으로 다시 시도해 주세요.");
      window.history.replaceState(null, "", route);
    }

    let active = true;
    let version = 0;
    let lastUser: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function update(session: Session | null) {
      const user = session?.user.id;
      if (user && user === lastUser) return;
      lastUser = user;
      const attempt = ++version;
      clearTimeout(timer);
      if (!session) { setShowTests(false); setAccount({ kind: "signed-out" }); return; }
      setAccount({ kind: "loading" });
      // Run outside Supabase's auth callback lock.
      timer = setTimeout(async () => {
        try {
          const { data, error } = await client.rpc("school_record_workspace");
          if (!active || version !== attempt) return;
          if (error) setAccount({ kind: "error" });
          else if (!data) setAccount({ kind: "blocked" });
          else if (data.role === "student") setAccount({ kind: "ready", workspace: data, user: user! });
          else {
            const supplements = await client.rpc("school_record_class_activity_supplements");
            if (!active || version !== attempt) return;
            const students = data.students.map(student => ({
              ...student,
              supplements: supplements.data?.filter(item => item.student_number === student.student_number) ?? [],
            }));
            setAccount({ kind: "ready", user: user!, workspace: {
              ...data, students, supplementsUnavailable: Boolean(supplements.error),
            } });
          }
        } catch {
          if (active && version === attempt) setAccount({ kind: "error" });
        }
      }, 0);
    }
    const listener = client.auth.onAuthStateChange((_event, session) => update(session));
    return () => {
      active = false;
      clearTimeout(timer);
      listener.data.subscription.unsubscribe();
    };
  }, [reload]);

  async function login() {
    if (startingLogin) return;
    setStartingLogin(true);
    setNotice("");
    try {
      const { error } = await getClient().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL(route, window.location.origin).href,
          queryParams: { hd: "hyfl.hs.kr", prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      setNotice("Google 로그인을 시작할 수 없습니다. 잠시 후 다시 시도하거나 학교에 문의해 주세요.");
      setStartingLogin(false);
    }
  }

  async function logout() {
    const { error } = await getClient().auth.signOut({ scope: "local" });
    setNotice(error ? "로그아웃에 실패했습니다. 다시 시도해 주세요." : "");
  }

  const teacher = account.kind === "ready" && account.workspace.role === "teacher" ? account.workspace : null;
  const testStudents = teacher?.students.filter(student => student.is_test) ?? [];
  const classStudents = teacher?.students.filter(student => !student.is_test) ?? [];

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <h1>{form.title}</h1>
        {(account.kind === "ready" || account.kind === "blocked" || account.kind === "error") &&
          <button type="button" className={styles.secondary} onClick={() => void logout()}>로그아웃</button>}
      </header>
      {notice && <p role="alert" className={styles.error}>{notice}</p>}
      {account.kind === "loading" && <p role="status">계정을 확인하는 중입니다.</p>}
      {account.kind === "signed-out" && <div className={styles.login}>
        <p>학교 Google 계정(@hyfl.hs.kr)으로 로그인하세요.</p>
        <button type="button" disabled={startingLogin} onClick={() => void login()}>학교 Google 계정으로 로그인</button>
      </div>}
      {account.kind === "blocked" && <p role="alert">작성 또는 열람 권한이 등록된 학교 계정으로 로그인하세요.</p>}
      {account.kind === "error" && <div className={styles.login}>
        <p role="alert">계정 정보를 불러오지 못했습니다.</p>
        <button type="button" onClick={() => setReload(value => value + 1)}>다시 불러오기</button>
      </div>}
      {account.kind === "ready" && (account.workspace.role === "student"
        ? <>
            {account.workspace.is_test && <p className={styles.testNotice}>테스트 계정으로 접속했습니다. 저장과 제출 내역은 교사 화면의 테스트 제출 현황에 표시됩니다.</p>}
            <StudentForm key={account.user} student={account.workspace} />
          </>
        : <>
            <div className={styles.buttonRow} aria-label="제출 현황 선택">
              <button type="button" className={styles.secondary} aria-pressed={!showTests}
                onClick={() => setShowTests(false)}>우리 반 제출 현황</button>
              {!!testStudents.length && <button type="button" className={styles.secondary} aria-pressed={showTests}
                onClick={() => setShowTests(true)}>테스트 제출 현황</button>}
            </div>
            <TeacherReport key={showTests ? "test" : account.user} teacher={{
              ...account.workspace,
              class_id: showTests ? `${account.workspace.class_id} 테스트` : account.workspace.class_id,
              students: showTests ? testStudents : classStudents,
            }} refresh={() => setReload(value => value + 1)}
              saveReview={async (request, reviewed) => {
                const { error } = await getClient().rpc("school_record_set_request_reviewed", {
                  p_student_number: request.student_number,
                  p_activity: request.activity,
                  p_revision: request.revision,
                  p_reviewed: reviewed,
                });
                if (error) throw error;
              }} />
          </>)}
    </main>
  );
}
