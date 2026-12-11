import assert from "node:assert/strict";
import test from "node:test";
import { readPriority, textFields, writePriority } from "../app/school-record/form.ts";

test("자율활동 순위를 ①, ②, ③으로 표시하고 선택 순서를 보존한다", () => {
  assert.match(textFields.priority, /①, ②, ③/);
  const choices = ["법원에 가다", "학급특색활동(지역사회 연계 활동)", "임원"];
  assert.deepEqual(readPriority(writePriority(choices)), choices);
});

test("기존 자유입력 순위를 선택 목록으로 덮어쓰지 않는다", () => {
  assert.deepEqual(readPriority("① 임원 ② 법원에 가다"), ["임원", "법원에 가다", ""]);
  assert.equal(readPriority("1순위 문화제, 2순위 모의유엔"), null);
  assert.equal(readPriority("① 임원 ① 문화제"), null);
});
