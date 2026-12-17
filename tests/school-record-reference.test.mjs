import assert from "node:assert/strict";
import test from "node:test";
import { activityOptions, activityNames, legacyScienceCareerIndex, scienceAutonomousIndex, referenceCategory, readPriority, writePriority } from "../app/school-record/form.ts";

test("기존 활동 번호와 진로 선택은 보존하고 새 자율 선택만 추가한다", () => {
  assert.equal(legacyScienceCareerIndex, 3);
  assert.equal(scienceAutonomousIndex, 18);
  assert.equal(activityOptions.careerActivities[3], "과학적 문제해결 서바이벌");
  assert.equal(activityOptions.autonomousActivities[17], "학급특색활동(지역사회 연계 활동)");
  assert.equal(activityNames({careerActivities: [3]}, "careerActivities"), "과학적 문제해결 서바이벌");
  assert.equal(activityNames({autonomousActivities: [18]}, "autonomousActivities"), "과학적 문제해결 서바이벌");
  assert.deepEqual(readPriority(writePriority(["과학적 문제해결 서바이벌"])), ["과학적 문제해결 서바이벌", "", ""]);
});

test("학교 안내표 분류는 공백 차이를 허용하고 확인되지 않은 항목을 임의 분류하지 않는다", () => {
  for (const name of ["수련활동", "교내 모의유엔", "전공 문화 학술제", "전공어 탐색 프로그램", "과학적 문제해결 서바이벌"]) assert.equal(referenceCategory(name), "autonomous");
  for (const name of ["데이터분석&코딩", "진로 탐색 특강", "영문학 세미나"]) assert.equal(referenceCategory(name), "career");
  assert.equal(referenceCategory("교내 독서 토론"), "unclassified");
});
