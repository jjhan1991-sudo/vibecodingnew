# DemoBoard

Next.js 16 (App Router) + TypeScript + shadcn/ui 로 만든 게시판입니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:3000
```

운영 빌드: `npm run build && npm start`

## 기능

- **회원가입 / 로그인 / 로그아웃**: 아이디 + 비밀번호만 사용
  - 아이디: 영문/숫자/_ 4~20자, 비밀번호: 4자 이상
  - 비밀번호는 `scrypt`(솔트 포함)로 해시 저장, 세션은 httpOnly 쿠키 + DB 세션 테이블(7일)
- **게시판**: 목록(페이지당 10개, 페이지네이션), 제목/내용 검색, 상세(조회수), 글쓰기
- **권한**: 글쓰기는 로그인 필요, 수정/삭제는 작성자 본인만 가능

## 구조

```
src/
  app/
    page.tsx                 # 게시글 목록
    login/, signup/          # 로그인 / 회원가입
    posts/new/               # 글쓰기
    posts/[id]/              # 상세
    posts/[id]/edit/         # 수정
    actions/auth.ts          # 회원가입·로그인·로그아웃 Server Actions
    actions/posts.ts         # 글 작성·수정·삭제 Server Actions
  components/                # 헤더, 폼 등 + shadcn/ui (components/ui)
  lib/
    db.ts                    # SQLite 연결 및 테이블 생성
    auth.ts                  # 비밀번호 해시, 세션
    posts.ts                 # 게시글 조회
```

## 데이터

Node.js 내장 `node:sqlite`를 사용하므로 별도 DB 설치가 필요 없습니다 (Node 22.13+ / 24 권장).
DB 파일은 첫 실행 시 `data/demoboard.db`에 자동 생성되며 git에는 포함되지 않습니다.
초기화하려면 서버를 끄고 `data/` 폴더를 삭제하세요.
