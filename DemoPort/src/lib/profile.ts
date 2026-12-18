// 사이트에 표시되는 모든 콘텐츠. 이 파일만 고치면 내용이 갱신됩니다.

export type SkillLevel = "입문" | "학습중" | "활용가능";

export type Skill = {
  name: string;
  summary: string;
  level: SkillLevel;
  topics: string[];
};

export type Project = {
  title: string;
  description: string;
  tags: string[];
  github?: string;
  demo?: string;
};

export const profile = {
  name: "정재한",
  role: "신입 엔지니어",
  tagline: "AI와 함께 성장하는 신입 엔지니어",
  email: "jjhan1991@gmail.com",
  // TODO: GitHub 주소가 정해지면 채워 주세요. 비워 두면 GitHub 버튼이 숨겨집니다.
  github: "",
  about: [
    "안녕하세요, 바이브코딩과 에이전틱 코딩으로 개발을 배우고 있는 신입 엔지니어 정재한입니다.",
    "AI 에이전트와 대화하며 아이디어를 빠르게 동작하는 결과물로 만드는 과정을 좋아합니다. 동시에 Python과 SwiftUI로 기본기를 다지며, 만든 것을 직접 이해하고 설명할 수 있는 개발자가 되는 것을 목표로 합니다.",
    "이 사이트도 Claude Code와 함께 만든 학습 결과물입니다.",
  ],
};

export const skills: Skill[] = [
  {
    name: "바이브코딩",
    summary: "아이디어를 AI와의 대화로 빠르게 프로토타입화합니다.",
    level: "학습중",
    topics: ["프롬프트 설계", "빠른 프로토타이핑", "반복 개선"],
  },
  {
    name: "에이전틱 코딩",
    summary: "Claude Code 같은 AI 에이전트로 개발 워크플로우를 자동화합니다.",
    level: "학습중",
    topics: ["Claude Code", "PRD 기반 개발", "코드 리뷰 자동화"],
  },
  {
    name: "Python",
    summary: "자동화 스크립트와 데이터 처리를 익히고 있습니다.",
    level: "학습중",
    topics: ["스크립트", "자동화", "데이터 처리"],
  },
  {
    name: "SwiftUI",
    summary: "선언형 UI로 iOS 앱을 만드는 법을 배우기 시작했습니다.",
    level: "입문",
    topics: ["iOS", "선언형 UI", "Xcode"],
  },
];

export const projects: Project[] = [
  {
    title: "DemoBoard",
    description:
      "ID/비밀번호 인증이 있는 게시판. Next.js와 shadcn/ui로 만들고 저장소를 SQLite에서 Neon PostgreSQL로 옮겼습니다.",
    tags: ["Next.js", "shadcn/ui", "PostgreSQL", "에이전틱 코딩"],
  },
  {
    title: "DemoPort",
    description:
      "지금 보고 계신 개발자 프로필 사이트. PRD를 먼저 쓰고 Claude Code로 구현했습니다.",
    tags: ["Next.js", "Tailwind CSS", "바이브코딩"],
  },
];
