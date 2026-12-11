This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## 시험 일정 안내

`components/lib/semester.ts`의 `SCHOOL_EXAMS`에서 확인된 시작일과 종료일을 관리합니다.
종료일이 미확인인 시험은 `end`를 생략하며, 시작일 다음 날부터 안내를 숨깁니다.
종료일을 입력하면 해당 날짜까지 시험 기간으로 표시합니다. 지난 시험은 홈 D-day와 배너에서 제외되며, 다음으로 확인된 학교 시험이 표시됩니다.

날짜 경계 테스트는 Node.js 22.6 이상에서 `npm test`로 실행합니다.
한국 시간 자정, 시험 전날·시작일·종료일·종료 다음 날, 종료일 미확인, 기말고사 선택을 검증합니다.

## 자율·진로활동 작성하기

학급 메뉴 **자율활동 → 자율·진로활동 작성하기** 또는 `/school-record`에서 이용합니다.

운영 연결 순서

1. 현재 학급 앱의 Supabase 프로젝트에 `supabase/migrations/20261211_add_school_record.sql`을 적용합니다.
2. Google Auth Platform에서 학교 Workspace용 웹 OAuth 클라이언트를 확인합니다. 기존 클라이언트가 있으면 재사용할 수 있습니다. Google의 승인된 리디렉션 URI에는 Supabase Google 설정 화면에 표시된 `https://<project-ref>.supabase.co/auth/v1/callback`을 등록하고, Supabase **Authentication → Sign In / Providers → Google**에 클라이언트를 설정합니다. 가능하면 Google OAuth 대상을 학교 조직 내부로 제한합니다.
3. Supabase **Authentication → URL Configuration**의 Redirect URLs에 `https://hyfl-class.vercel.app/school-record`를 추가합니다. 시험용 주소가 필요하면 해당 주소를 개별 등록합니다.
4. Supabase 관리자 권한으로 `school_record_private.members`에 학교 계정 명단을 등록합니다. 필드는 `email, display_name, student_number, class_id, role`입니다. 학생은 학번 5자리와 `student`, 교사는 빈 학번과 `teacher`를 사용합니다. 담당 교사와 학생에게 동일한 학급 식별자(예: `2026 2학년 2반`)를 지정합니다. 실명 명단과 OAuth 비밀 값은 GitHub에 올리지 않습니다.
5. 실제 학생 계정과 담당 교사 계정으로 로그인, 학생 임시저장·재접속·제출, 교사의 학급 현황·제출본 조회·엑셀 다운로드를 확인한 뒤 학생들에게 링크를 배포합니다.

Google 로그인과 별도로 등록된 계정과 담당 학급을 데이터베이스에서 검사합니다. 교사에게 임시저장 답변은 제공하지 않으며, 제출 이후에는 학생이 덮어쓸 수 없습니다.
