-- 0001_init.sql
-- 成绩分析平台初始表结构 + RLS 安全策略（PRD §8）
-- 执行方式：Supabase Dashboard → SQL Editor → 粘贴 → Run
-- 已执行过的语句可重复执行（幂等）

-- ============ 班级 ============
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  grade text,
  created_at timestamptz not null default now()
);

-- ============ 学生 ============
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_no text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (class_id, student_no)
);

-- ============ 考试 ============
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null,
  exam_date date,
  created_at timestamptz not null default now()
);

-- ============ 成绩（长表：一行 = 一个学生一次考试一科） ============
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject text not null,
  score numeric not null check (score >= 0),
  full_score numeric not null default 100,
  created_at timestamptz not null default now(),
  unique (exam_id, student_id, subject)
);

create index if not exists scores_exam_idx on public.scores(exam_id);
create index if not exists scores_student_idx on public.scores(student_id);

-- ============ 行级安全（RLS）：教师只能读写自己班级的数据 ============

alter table public.classes enable row level security;
drop policy if exists "教师管理自己的班级" on public.classes;
create policy "教师管理自己的班级"
  on public.classes for all
  using (auth.uid() = teacher_id)
  with check (auth.uid() = teacher_id);

alter table public.students enable row level security;
drop policy if exists "教师管理本班学生" on public.students;
create policy "教师管理本班学生"
  on public.students for all
  using (exists (select 1 from public.classes c
                 where c.id = students.class_id and c.teacher_id = auth.uid()))
  with check (exists (select 1 from public.classes c
                      where c.id = students.class_id and c.teacher_id = auth.uid()));

alter table public.exams enable row level security;
drop policy if exists "教师管理本班考试" on public.exams;
create policy "教师管理本班考试"
  on public.exams for all
  using (exists (select 1 from public.classes c
                 where c.id = exams.class_id and c.teacher_id = auth.uid()))
  with check (exists (select 1 from public.classes c
                      where c.id = exams.class_id and c.teacher_id = auth.uid()));

alter table public.scores enable row level security;
drop policy if exists "教师管理本班成绩" on public.scores;
create policy "教师管理本班成绩"
  on public.scores for all
  using (exists (select 1 from public.exams e
                 join public.classes c on c.id = e.class_id
                 where e.id = scores.exam_id and c.teacher_id = auth.uid()))
  with check (exists (select 1 from public.exams e
                      join public.classes c on c.id = e.class_id
                      where e.id = scores.exam_id and c.teacher_id = auth.uid()));
