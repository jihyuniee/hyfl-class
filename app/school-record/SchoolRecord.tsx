"use client";

import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  activityOptions, count, form, priorityMarkers, readPriority, submissionIssue, summaryFields, textFields, writePriority,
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

type Saved = { answers: Answers; revision: number; updated_at: string; submitted_at: string | null };
type Student = {
  role: "student"; name: string; class_id: string; student_number: string; response: Saved | null; is_test?: boolean;
};
export type ReportRow = {
  student_number: string; name: string; status: "missing" | "draft" | "submitted";
  updated_at: string | null; submitted_at: string | null; answers: Answers | null; is_test?: boolean;
};
export type Teacher = { role: "teacher"; name: string; class_id: string; students: ReportRow[] };

const exampleAnswers: Answers = {
  autonomousActivities: [0, 5],
  priority: "① 임원 ② 법원에 가다",
  autonomous: "학급 회의에서 의견이 갈린 안건을 정리해 반 친구들이 각 선택의 장단점을 비교할 수 있게 했다.",
  careerActivities: [0, 5],
  career: "탐구 질문을 바꾸니 같은 자료에서도 다른 해석이 나올 수 있다는 점이 인상 깊었다.",
  role: "학급 회의 기록",
  effort: "발표가 어려운 친구의 의견도 회의 전에 받아 정리했다.",
  reflection: "서로 다른 의견을 정확히 옮겨 적는 게 중요하다는 점을 배웠다.",
  contribution: "결정된 사항과 다음 할 일을 학급 게시판에 정리했다.",
  learning: "읽은 내용을 질문으로 바꿔 적으니 다음 수업에서 궁금한 점을 바로 확인할 수 있었다.",
  selfPraise: "모둠 발표 자료의 기준이 서로 달라, 팀원들과 비교 기준을 먼저 정하고 자료를 다시 정리했다.",
  gratitude: "예시친구에게 고마웠다. 모둠 실습에 늦게 합류한 내게 진행 상황을 차분히 설명해 주었다.",
  roleModel: "예시친구가 발표를 앞두고 팀원의 질문을 모아 함께 연습하는 모습이 본보기가 되었다.",
};
const exampleTime = "2026-12-11T02:30:00.000Z";
const exampleStudent: Student = {
  role: "student", class_id: "예시 학급", student_number: "00001", name: "예시학생 A",
  response: { answers: exampleAnswers, revision: 1, updated_at: exampleTime, submitted_at: null },
};
const exampleTeacher: Teacher = {
  role: "teacher", class_id: "예시 학급", name: "예시 교사",
  students: [
    { student_number: "00001", name: "예시학생 A", status: "submitted", updated_at: exampleTime, submitted_at: exampleTime, answers: exampleAnswers },
    { student_number: "00002", name: "예시학생 B", status: "draft", updated_at: exampleTime, submitted_at: null, answers: null },
    { student_number: "00003", name: "예시학생 C", status: "missing", updated_at: null, submitted_at: null, answers: null },
  ],
};

type Account =
  | { kind: "loading" | "signed-out" | "blocked" | "error" }
  | { kind: "ready"; workspace: Student | Teacher; user: string };

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id} className={styles.section}><h2>{title}</h2><div className={styles.sectionBody}>{children}</div></section>;
}

function Checklist({ field, columns, answers, onChange }: {
  field: ActivityField; columns: ReadonlyArray<readonly string[]>;
  answers: Answers; onChange: (key: ActivityField, values: number[]) => void;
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

function StudentForm({ student, preview = false }: { student: Student; preview?: boolean }) {
  const [saved, setSaved] = useState(student.response);
  const [answers, setAnswers] = useState<Answers>(student.response?.answers ?? {});
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const saving = useRef(false);
  const submitted = Boolean(saved?.submitted_at);
  const dirty = JSON.stringify(answers) !== JSON.stringify(saved?.answers ?? {});
  const summaryCount = summaryFields.reduce((sum, key) => sum + count(answers[key]), 0);
  const priorities = readPriority(answers.priority);
  const selectedActivities = activityOptions.autonomousActivities.filter((_, index) => answers.autonomousActivities?.includes(index));
  const sections = ["autonomous", "career", "summary", "other"] as const;

  useEffect(() => {
    if (preview || !dirty || submitted) return;
    const handleUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [dirty, preview, submitted]);

  function field(key: TextField, rows = 2, limit?: number, label = textFields[key]) {
    const tooLong = Boolean(limit && count(answers[key]) > limit);
    return (
      <label className={styles.answer}>
        <span>{label}</span>
        <textarea rows={rows} value={answers[key] ?? ""} maxLength={4000} aria-invalid={tooLong || undefined}
          onChange={event => setAnswers(previous => ({ ...previous, [key]: Array.from(event.target.value).slice(0, 2000).join("") }))} />
        {limit && <small className={tooLong ? styles.error : undefined}>{count(answers[key])} / {limit}자{tooLong && ` · ${count(answers[key]) - limit}자 초과`}</small>}
      </label>
    );
  }

  async function save(submit: boolean) {
    if (saving.current || submitted) return;
    if (submit) {
      const issue = submissionIssue(answers);
      if (issue) { setError(issue); setConfirmSubmit(false); return; }
    }

    if (preview) {
      const now = new Date().toISOString();
      setSaved({
        answers, revision: (saved?.revision ?? 0) + 1, updated_at: now, submitted_at: submit ? now : null,
      });
      setConfirmSubmit(false);
      setError("");
      setMessage(submit ? "예시 답변을 제출했습니다." : "예시 답변을 임시저장했습니다.");
      return;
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
        {sections.map((id, index) => <a key={id} href={`#${id}`}>{form.sections[index]}</a>)}
      </nav>
      <fieldset className={styles.formFields} disabled={pending || submitted || confirmSubmit}>
        <legend>항목 및 내용</legend>
        <Section id="autonomous" title={form.sections[0]}>
          <Checklist field="autonomousActivities" columns={form.autonomousColumns} answers={answers} onChange={choose} />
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
          {field("autonomous", 6, 500)}
        </Section>
        <Section id="career" title={form.sections[1]}>
          <p>{form.careerPrompts[0]} 추가 내용은 선택 사항입니다.</p>
          <Checklist field="careerActivities" columns={form.careerColumns} answers={answers} onChange={choose} />
          {field("career", 5, 500)}
        </Section>
        <Section id="summary" title={form.sections[2]}>
          {field("role")}
          <h3>{form.summary[1]}</h3>
          {summaryFields.slice(1).map(key => <div key={key}>{field(key, 3)}</div>)}
          <small className={summaryCount > 300 ? styles.error : undefined}>종합 의견 합계 {summaryCount} / 300자{summaryCount > 300 && ` · ${summaryCount - 300}자 초과`}</small>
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
  const [previewMode, setPreviewMode] = useState<"student" | "excel" | "test" | null>(null);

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
      if (!session) { setPreviewMode(null); setAccount({ kind: "signed-out" }); return; }
      setAccount({ kind: "loading" });
      // Run outside Supabase's auth callback lock.
      timer = setTimeout(async () => {
        try {
          const { data, error } = await client.rpc("school_record_workspace");
          if (!active || version !== attempt) return;
          if (error) setAccount({ kind: "error" });
          else if (!data) setAccount({ kind: "blocked" });
          else setAccount({ kind: "ready", workspace: data, user: user! });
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
            {account.workspace.is_test && <p className={styles.previewNotice}>테스트 계정으로 접속했습니다. 저장과 제출 내역은 교사 화면의 테스트 제출 현황에 표시됩니다.</p>}
            <StudentForm key={account.user} student={account.workspace} />
          </>
        : <>
            <div className={styles.buttonRow} aria-label="교사 미리보기">
              <button type="button" className={styles.secondary} aria-pressed={previewMode === null}
                onClick={() => setPreviewMode(null)}>우리 반 제출 현황</button>
              <button type="button" className={styles.secondary} aria-pressed={previewMode === "student"}
                onClick={() => setPreviewMode("student")}>학생 작성 화면 미리보기</button>
              <button type="button" className={styles.secondary} aria-pressed={previewMode === "excel"}
                onClick={() => setPreviewMode("excel")}>예시 엑셀 보기</button>
              {!!testStudents.length && <button type="button" className={styles.secondary} aria-pressed={previewMode === "test"}
                onClick={() => setPreviewMode("test")}>테스트 제출 현황</button>}
            </div>
            {(previewMode === "student" || previewMode === "excel") && <p className={styles.previewNotice}>가상 학생 자료로 보는 미리보기입니다. 입력·저장·제출은 이 화면에서만 체험할 수 있습니다.</p>}
            {previewMode === "student"
              ? <StudentForm student={exampleStudent} preview />
              : previewMode === "excel"
                ? <TeacherReport key="example" teacher={exampleTeacher} example />
                : <TeacherReport key={previewMode === "test" ? "test" : account.user} teacher={{
                  ...account.workspace,
                  class_id: previewMode === "test" ? `${account.workspace.class_id} 테스트` : account.workspace.class_id,
                  students: previewMode === "test" ? testStudents : classStudents,
                }} refresh={() => setReload(value => value + 1)} />}
          </>)}
    </main>
  );
}
