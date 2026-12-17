export const autonomousLimit = 2000;
export const careerByteGuide = 1500;

export function countCareerBytes(value: string) {
  return new TextEncoder().encode(value.replace(/\r\n?/g, "\n")).length;
}

export const form = {
  "title": "자율·진로활동 작성하기",
  "autonomousColumns": [
    [
      "임원",
      "수련활동",
      "문화제",
      "전공어탐색프로그램",
      "문학답사",
      "법원에 가다",
      "지리인싸이트",
      "또래상담",
      "강동교육벨트 학교연합 프로그램"
    ],
    [
      "모의유엔",
      "고전깊이읽기",
      "청람관 과거제",
      "학교홍보대사단",
      "매쓰컨넥트",
      "역사네컷",
      "전공문화학술제",
      "한영키퍼",
      "학급특색활동(지역사회 연계 활동)",
      "과학적 문제해결 서바이벌"
    ]
  ],
  "careerColumns": [
    [
      "영문학 세미나",
      "고전기반현대사회연구",
      "진로탐색특강",
      "과학적 문제해결 서바이벌"
    ],
    [
      "교내경영자과정",
      "데이터분석&코딩",
      "진로심화스터디"
    ]
  ],
  "sections": [
    `자율 (${autonomousLimit.toLocaleString("ko-KR")}자)`,
    "진로 (500자)",
    "종합 의견 (300자)",
    "기타"
  ],
  "autonomousPrompts": [
    "참여한 활동 중 기재를 희망하는 활동만 체크하고, ①, ②, ③ 순서로 선택하세요.",
    "선택한 자율활동의 구체적인 활동 내용을 작성하세요."
  ],
  "careerPrompts": [
    "참여한 진로활동 중 기재를 희망하는 활동만 체크하세요.",
    "선택한 진로활동의 구체적인 활동 내용을 작성하세요."
  ],
  "summary": [
    "[공동체 역량] 1인 1역할:",
    "자기평가:",
    "잘하려고 애쓴 점:",
    "배우거나 느낀 점:",
    "기타 학급에 기여한 점:",
    "[학습역량] 학습 방법적인 면에서의 경험을 통한 깨달음"
  ],
  "other": [
    "자신을 적극 칭찬하기",
    "선행이나 학급·학교 활동 중 스스로 칭찬하고 싶은 일을 구체적으로 적으세요. (예: 모둠 활동에서 의견이 엇갈렸을 때 친구들의 의견을 차례로 듣고, 모두가 동의한 부분을 정리해 활동 방향을 함께 정함)",
    "우리 반 친구 칭찬하기",
    "갈등을 중재해 준 일, 질문에 친절하게 답해 준 일, 양보하거나 배려한 일처럼 구체적인 사례를 떠올려 보세요.",
    "헤어지기 전에 ‘고마움’을 꼭 전하고 싶은 친구(2명)과 이유",
    "여러 생활 면에서 나에게 좋은 본보기가 되어주었던 친구(2명)과 이유"
  ]
} as const;

export const textFields = {
  priority: form.autonomousPrompts[0],
  autonomous: form.autonomousPrompts[1],
  career: form.careerPrompts[1],
  role: form.summary[0],
  effort: form.summary[2],
  reflection: form.summary[3],
  contribution: form.summary[4],
  learning: form.summary[5],
  selfPraise: form.other[1],
  gratitude: form.other[4],
  roleModel: form.other[5],
} as const;

export type TextField = keyof typeof textFields;
export type ActivityField = "autonomousActivities" | "careerActivities";
export type Answers = Partial<Record<TextField, string> & Record<ActivityField, number[]>>;

export const summaryFields = ["role", "effort", "reflection", "contribution", "learning"] as const;
export const activityOptions = {
  autonomousActivities: form.autonomousColumns.flat(),
  careerActivities: form.careerColumns.flat(),
};

// Keep all existing stored indices stable. Science survival was formerly career index 3.
export const legacyScienceCareerIndex = 3;
export const scienceAutonomousIndex = 18;

export type ReferenceCategory = "autonomous" | "career" | "unclassified";
export function referenceCategory(activity: string): ReferenceCategory {
  const normalized = activity.replace(/\s+/gu, "");
  if (["교내모의유엔", "전공어탐색프로그램", "전공문화학술제", "수련활동", "문화제",
    "고전깊이읽기", "과학적문제해결서바이벌", "문학답사", "매쓰컨넥트", "법원에가다",
    "역사네컷", "지리인싸이트", "학교홍보대사단", "강동교육벨트학교연합교육과정", "강동교육벨트학교연합프로그램"].includes(normalized)) return "autonomous";
  if (["영문학세미나", "교내경영자과정", "고전기반현대사회연구", "데이터분석&코딩",
    "진로심화스터디", "진로탐색특강", "피지컬컴퓨팅", "사이언스360"].includes(normalized)) return "career";
  return "unclassified";
}

export function count(value = "") {
  return Array.from(value).length;
}

export function activityNames(answers: Answers, key: ActivityField) {
  return activityOptions[key].filter((_, index) => answers[key]?.includes(index)).join(", ");
}

export function submissionIssue(answers: Answers) {
  if (count(answers.autonomous) > autonomousLimit) {
    return `자율활동 내용을 ${autonomousLimit.toLocaleString("ko-KR")}자 이내로 작성하세요.`;
  }
  if (summaryFields.reduce((sum, key) => sum + count(answers[key]), 0) > 300) {
    return "종합 의견을 모두 합해 300자 이내로 작성하세요.";
  }
  if (!Object.values(answers).some(value => typeof value === "string" ? value.trim() : value.length)) {
    return "참여 활동을 체크하거나 답변을 한 항목 이상 작성하세요.";
  }
}


export const priorityMarkers = ["①", "②", "③"] as const;

export function readPriority(text = ""): string[] | null {
  if (!text.trim()) return ["", "", ""];
  const pattern = /([①②③])\s*([^①②③]+?)(?=\s*[①②③]|$)/gu;
  const parts = [...text.matchAll(pattern)];
  if (!parts.length || parts[0].index !== 0 || parts.map(part => part[0]).join("").replace(/\s+/gu, "") !== text.replace(/\s+/gu, "")) return null;
  const slots = ["", "", ""];
  for (const [, marker, raw] of parts) {
    const index = priorityMarkers.findIndex(value => value === marker);
    const name = raw.trim();
    if (slots[index] || !activityOptions.autonomousActivities.some(value => value === name)) return null;
    slots[index] = name;
  }
  return slots;
}

export function writePriority(slots: string[]) {
  return slots.map((name, index) => name ? `${priorityMarkers[index]} ${name}` : "").filter(Boolean).join("\n");
}
