"use client";

import { useState } from "react";
import type { ReportRow, Teacher } from "./SchoolRecord";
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

async function downloadReport(teacher: Teacher, example: boolean) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const columns = ["학번", "이름", "제출 상태", "마지막 저장", "제출 시각", ...responseEntries({}).map(([label]) => label)];
  const rows = teacher.students.map(student => [
    student.student_number, student.name, statusLabels[student.status],
    formatDate(student.updated_at), formatDate(student.submitted_at),
    ...responseEntries(student.answers ?? {}).map(([, value]) => value),
  ].map(value => ({ value, type: String, wrap: true })));
  const header = columns.map(value => ({ value, type: String, fontWeight: "bold" as const, backgroundColor: "#E5EDF5" }));
  await writeXlsxFile([header, ...rows], {
    sheet: "제출 현황 및 답변",
    columns: columns.map((_name, index) => ({ width: index < 3 ? 13 : index < 5 ? 22 : 35 })),
  }).toFile(`${example ? "예시_" : ""}자율-진로활동_${teacher.class_id.replace(/[^\p{L}\p{N}-]/gu, "-")}.xlsx`);
}

export function TeacherReport({ teacher, refresh, example = false }: { teacher: Teacher; refresh?: () => void; example?: boolean }) {
  const [filter, setFilter] = useState<keyof typeof statusLabels | "all">("all");
  const [selected, setSelected] = useState<ReportRow | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const counts = { missing: 0, draft: 0, submitted: 0 };
  for (const row of teacher.students) counts[row.status]++;
  const visible = teacher.students.filter(row => filter === "all" || row.status === filter);

  async function download() {
    setError("");
    setDownloading(true);
    try {
      await downloadReport(teacher, example);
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
      </div>
      <div className={styles.toolbar}>
        <label>제출 상태 <select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
          <option value="all">전체</option>
          {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <div className={styles.buttonRow}>
          {refresh && <button type="button" className={styles.secondary} onClick={refresh}>새로고침</button>}
          <button type="button" disabled={downloading || !teacher.students.length} onClick={() => void download()}>{example ? "예시 엑셀 내려받기" : "학급 전체 엑셀 내려받기"}</button>
        </div>
      </div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.tableScroll}>
        <table>
          <thead><tr><th scope="col">학번</th><th scope="col">이름</th><th scope="col">상태</th><th scope="col">제출 시각</th><th scope="col">답변</th></tr></thead>
          <tbody>{visible.map(row => (
            <tr key={row.student_number}>
              <td>{row.student_number}</td><td>{row.name}</td><td>{statusLabels[row.status]}</td>
              <td>{formatDate(row.submitted_at) || "—"}</td>
              <td>{row.answers && <a href="#submitted-response" onClick={() => setSelected(row)} aria-label={`${row.name} 답변 보기`}>보기</a>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {!visible.length && <p>표시할 학생이 없습니다.</p>}
      {selected?.answers && <section id="submitted-response" className={styles.section} tabIndex={-1}>
        <h2>{selected.student_number} {selected.name} 제출 답변</h2>
        <dl className={styles.responses}>{responseEntries(selected.answers).map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>
        ))}</dl>
        <div className={styles.sectionBody}><button type="button" className={styles.secondary} onClick={() => setSelected(null)}>답변 닫기</button></div>
      </section>}
    </section>
  );
}
