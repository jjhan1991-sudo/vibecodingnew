import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bot, Code, ExternalLink, Mail, Smartphone, Sparkles, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { profile, projects, skills, type SkillLevel } from "@/lib/profile";
import { cn } from "@/lib/utils";

const skillIcons: Record<string, LucideIcon> = {
  바이브코딩: Sparkles,
  "에이전틱 코딩": Bot,
  Python: Terminal,
  SwiftUI: Smartphone,
};

const levelStep: Record<SkillLevel, number> = { 입문: 1, 학습중: 2, 활용가능: 3 };

function Section({
  id,
  title,
  eyebrow,
  children,
  className,
}: {
  id: string;
  title: string;
  eyebrow: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("py-16 sm:py-20", className)}>
      <div className="mx-auto w-full max-w-5xl px-4">
        <p className="text-sm font-medium text-muted-foreground">{eyebrow}</p>
        <h2 id={`${id}-title`} className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          {title}
        </h2>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="border-b">
        <div className="mx-auto w-full max-w-5xl px-4 py-20 sm:py-28">
          <Badge variant="secondary">{profile.role} · Learner</Badge>
          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
            안녕하세요, <br className="sm:hidden" />
            {profile.name}입니다.
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            {profile.tagline}. 바이브코딩과 에이전틱 코딩으로 만들고, Python과 SwiftUI로
            기본기를 다지고 있습니다.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#contact" className={buttonVariants({ size: "lg", className: "px-4" })}>
              연락하기 <ArrowRight data-icon="inline-end" />
            </a>
            <a
              href="#projects"
              className={buttonVariants({ size: "lg", variant: "outline", className: "px-4" })}
            >
              프로젝트 보기
            </a>
            {profile.github && (
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ size: "lg", variant: "ghost", className: "px-4" })}
              >
                <Code data-icon="inline-start" /> GitHub
              </a>
            )}
          </div>
        </div>
      </section>

      {/* About */}
      <Section id="about" eyebrow="About" title="저는 이런 사람입니다">
        <div className="max-w-3xl space-y-4 leading-relaxed text-muted-foreground">
          {profile.about.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </Section>

      {/* Skills */}
      <Section id="skills" eyebrow="Skills" title="배우고 있는 기술" className="bg-muted/40">
        <ul className="grid gap-4 sm:grid-cols-2">
          {skills.map((skill) => {
            const Icon = skillIcons[skill.name] ?? Code;
            const step = levelStep[skill.level];
            return (
              <li key={skill.name}>
                <Card className="h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-3">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Icon className="size-5 text-muted-foreground" aria-hidden />
                        {skill.name}
                      </CardTitle>
                      <Badge variant="outline">{skill.level}</Badge>
                    </div>
                    <CardDescription>{skill.summary}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div
                      className="flex gap-1"
                      role="img"
                      aria-label={`학습 단계 3단계 중 ${step}단계: ${skill.level}`}
                    >
                      {[1, 2, 3].map((n) => (
                        <span
                          key={n}
                          className={cn(
                            "h-1.5 flex-1 rounded-full",
                            n <= step ? "bg-primary" : "bg-muted",
                          )}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {skill.topics.map((topic) => (
                        <Badge key={topic} variant="secondary">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      </Section>

      {/* Projects */}
      <Section id="projects" eyebrow="Projects" title="만든 것들">
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.title}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base">{project.title}</CardTitle>
                  <CardDescription className="leading-relaxed">
                    {project.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      {tag}
                    </Badge>
                  ))}
                </CardContent>
                {(project.github || project.demo) && (
                  <CardFooter className="gap-2">
                    {project.github && (
                      <a
                        href={project.github}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ size: "sm", variant: "outline" })}
                      >
                        <Code data-icon="inline-start" /> 코드
                      </a>
                    )}
                    {project.demo && (
                      <a
                        href={project.demo}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonVariants({ size: "sm", variant: "outline" })}
                      >
                        <ExternalLink data-icon="inline-start" /> 데모
                      </a>
                    )}
                  </CardFooter>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </Section>

      {/* Contact */}
      <Section id="contact" eyebrow="Contact" title="함께 이야기해요" className="bg-muted/40">
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="text-base">협업, 스터디, 채용 제안 모두 환영합니다</CardTitle>
            <CardDescription>메일 주시면 빠르게 답장드릴게요.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <a href={`mailto:${profile.email}`} className={buttonVariants({ size: "lg", className: "px-4" })}>
              <Mail data-icon="inline-start" /> {profile.email}
            </a>
            {profile.github && (
              <a
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ size: "lg", variant: "outline", className: "px-4" })}
              >
                <Code data-icon="inline-start" /> GitHub
              </a>
            )}
          </CardContent>
        </Card>
      </Section>
    </>
  );
}
