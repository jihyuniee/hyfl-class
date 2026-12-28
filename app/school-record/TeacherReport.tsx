"use client";

import { useState } from "react";
import type { ClassSupplement, ReportRow, Teacher } from "./SchoolRecord";
import { activityNames, textFields, type Answers, type TextField } from "./form";
import styles from "./school-record.module.css";

const statusLabels = { missing: "미제출", draft: "작성 중", submitted: "제출 완료" } as const;
const reportLabels: Record<TextField, string> = {
  priority: "자율 기재 희망 순서", autonomous: "자율 활동 내용", career: "진로 추가 내용",
  role: "1인 1역할", effort: "잘하려고 애쓴 점", reflection: "배우거나 느낀 점",
  contribution: "기타 학급 기여", learning: "학습역량", selfPraise: "자신을 적극 칭찬하기",
  gratitude: "고마움을 전하고 싶은 친구와 이유", roleModel: "본보기가 되어준 친구와 이유",
};
const fields = Object.keys(textFields) as TextField[];
const reviewActivities = new Set([
  "고전기반현대사회연구",
  "역사네컷",
  "담임 작성본 · 자율·자치활동",
  "담임 작성본 · 진로활동",
]);

function reviewRequests(row: ReportRow) {
  return (row.supplements ?? []).filter(item => reviewActivities.has(item.activity) && item.supplement.trim());
}

export function formatDate(value?: string | null) {
  return value ? new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", dateStyle: "short", timeStyle: "short",
  }).format(new Date(value)) : "";
}

function responseEntries(answers: Answers): [string, string][] {
  return [
    ["자율 참여 활동", activityNames(answers, "autonomousActivities")],
    ["진로 참여 활동", activityNames(answers, "careerActivities")],
    ...fields.map((key): [string, string] => [reportLabels[key], answers[key] ?? ""]),
  ];
}

async function downloadReport(teacher: Teacher) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const columns = ["학번", "이름", "제출 상태", "마지막 저장", "제출 시각", ...responseEntries({}).map(([label]) => label), "활동별 덧붙인 내용"];
  const rows = teacher.students.map(student => [
    student.student_number, student.name, statusLabels[student.status],
    formatDate(student.updated_at), formatDate(student.submitted_at),
    ...responseEntries(student.answers ?? {}).map(([, value]) => value),
    (student.supplements ?? []).map(({ activity, supplement }) => `${activity}\n${supplement}`).join("\n\n"),
  ].map(value => ({ value, type: String, wrap: true })));
  const header = columns.map(value => ({ value, type: String, fontWeight: "bold" as const, backgroundColor: "#E5EDF5" }));
  await writeXlsxFile([header, ...rows], {
    sheet: "제출 현황 및 답변",
    columns: columns.map((_name, index) => ({ width: index < 3 ? 13 : index < 5 ? 22 : 35 })),
  }).toFile(`자율-진로활동_${teacher.class_id.replace(/[^\p{L}\p{N}-]/gu, "-")}.xlsx`);
}

type SaveReview = (request: ClassSupplement, reviewed: boolean) => Promise<void>;

function ReviewRequest({ request, saveReview }: { request: ClassSupplement; saveReview: SaveReview }) {
  const reviewed = request.reviewed;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  async function save(checked: boolean) {
    setSaving(true);
    setError(false);
    try {
      await saveReview(request, checked);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <dt>{request.activity}</dt>
      <dd>{request.supplement}</dd>
      <dd>
        <label>
          <input type="checkbox" checked={reviewed} disabled={saving}
            onChange={event => void save(event.target.checked)} /> 확인 완료
        </label>
        {error && <p role="alert" className={styles.error}>확인 상태를 저장하지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}
      </dd>
    </div>
  );
}

export function TeacherReport({ teacher, refresh, saveReview }: { teacher: Teacher; refresh: () => void; saveReview: SaveReview }) {
  const [reviewStates, setReviewStates] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<keyof typeof statusLabels | "all" | "review">("all");
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const counts = { missing: 0, draft: 0, submitted: 0 };
  for (const row of teacher.students) counts[row.status]++;
  const selectedRow = teacher.students.find(row => row.student_number === selected?.student_number);
  const reviewEnabled = teacher.class_id === "2026 2학년 2반";
  const reviewRows = reviewEnabled ? teacher.students.flatMap(row => {
    const requests = reviewRequests(row);
    return requests.length ? [{ row, requests }] : [];
  }) : [];
  const reviewing = filter === "review";
  const visible = teacher.students.filter(row => filter === "all" || row.status === filter);

  async function download() {
    setError("");
    setDownloading(true);
    try {
      await downloadReport(teacher);
    } catch {
      setError("엑셀을 내려받지 못했습니다. 잠시 후 다시 시도하세요.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className={styles.report}>
      <h2>{teacher.class_id} 제출 현황</h2>
      <div className={styles.metrics}>
        <span>전체 <strong>{teacher.students.length}명</strong></span>
        <span>제출 완료 <strong>{counts.submitted}명</strong></span>
        <span>작성 중 <strong>{counts.draft}명</strong></span>
        <span>미제출 <strong>{counts.missing}명</strong></span>
        {reviewEnabled && !teacher.supplementsUnavailable && (
          <span>수정 요청 <strong>{reviewRows.length}명</strong></span>
        )}
      </div>
      <div className={styles.toolbar}>
        <label>학생 보기 <select value={filter} onChange={event => {
          setSelected(null);
          setFilter(event.target.value as typeof filter);
        }}>
          <option value="all">전체</option>
          {reviewEnabled && <option value="review">수정 요청한 학생만</option>}
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <div className={styles.buttonRow}>
          <button type="button" className={styles.secondary} onClick={() => {
            setReviewStates({});
            refresh();
          }}>새로고침</button>
          <button type="button" disabled={downloading || !teacher.students.length} onClick={() => void download()}>학급 전체 엑셀 내려받기</button>
        </div>
      </div>
      {teacher.supplementsUnavailable && <p role="alert" className={styles.error}>활동별로 덧붙인 내용을 불러오지 못했습니다. 새로고침해 주세요.</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {reviewing ? (
        <section className={styles.section} aria-label="학생 수정 요청">
          <h2>학생 수정 요청</h2>
          <div className={styles.sectionBody}>
            {!teacher.supplementsUnavailable && !reviewRows.length && <p>저장된 수정 요청이 없습니다.</p>}
            {reviewRows.map(({ row, requests }) => (
              <article className={styles.activityReference} key={row.student_number}>
                <h3>{row.student_number} {row.name} · {requests.length}건</h3>
                <dl className={styles.responses}>
                  {requests.map(request => {
                    const key = JSON.stringify([request.student_number, request.activity, request.revision]);
                    return <ReviewRequest key={key}
                      request={{ ...request, reviewed: reviewStates[key] ?? request.reviewed }}
                      saveReview={async (item, checked) => {
                        await saveReview(item, checked);
                        setReviewStates(previous => ({ ...previous, [key]: checked }));
                      }} />;
                  })}
                </dl>
              </article>
            ))}
          </div>
        </section>
      ) : <>
      <div className={styles.tableScroll}>
        <table>
          <thead><tr><th scope="col">학번</th><th scope="col">이름</th><th scope="col">상태</th><th scope="col">제출 시각</th><th scope="col">답변</th></tr></thead>
          <tbody>{visible.map(row => (
            <tr key={row.student_number}>
              <td>{row.student_number}</td><td>{row.name}</td><td>{statusLabels[row.status]}</td>
              <td>{formatDate(row.submitted_at) || "—"}</td>
              <td>{(row.answers || Boolean(row.supplements?.length)) && <a href="#submitted-response" onClick={() => setSelected(row)} aria-label={`${row.name} 답변 보기`}>보기</a>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!visible.length && <p>표시할 학생이 없습니다.</p>}
      {selectedRow && <section id="submitted-response" className={styles.section} tabIndex={-1}>
        <h2>{selectedRow.student_number} {selectedRow.name} 작성 내용</h2>
        {selectedRow.answers && <dl className={styles.responses}>{responseEntries(selectedRow.answers).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>
        ))}</dl>}
        {!!selectedRow.supplements?.length && <dl className={styles.responses}>
          {selectedRow.supplements.map(({ activity, supplement }) => (
            <div key={activity}><dt>{activity} · 덧붙인 내용</dt><dd>{supplement}</dd></div>
          ))}
        </dl>}
        <div className={styles.sectionBody}><button type="button" className={styles.secondary} onClick={() => setSelected(null)}>답변 닫기</button></div>
      </section>}
      </>}
    </section>
  );
}
