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
    db.ts                    # Neon 연결 및 테이블 자동 생성
    auth.ts                  # 비밀번호 해시, 세션
    posts.ts                 # 게시글 조회
```

## 데이터베이스 (Neon PostgreSQL)

`.env` 파일에 Neon 접속 문자열을 넣어야 합니다 (`.env`는 git에 올라가지 않습니다).

```
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require"
```

드라이버는 `@neondatabase/serverless`를 사용하며, 서버가 처음 DB에 접근할 때
`users`, `sessions`, `posts` 테이블이 없으면 자동으로 생성합니다.
