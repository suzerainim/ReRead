-- Таблица пользователей (расширяем auth.users)
create table if not exists public.user_profiles (
  id uuid references auth.users on delete cascade primary key,
  display_name text,
  reader_settings jsonb default '{}'::jsonb,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Таблица книг в библиотеке пользователя
create table if not exists public.books (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  title text not null,
  author text,
  cover_url text,
  content text not null,
  chapters jsonb default '[]'::jsonb,
  file_format text default 'txt',
  total_pages integer default 0,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- Таблица прогресса чтения
create table if not exists public.reading_progress (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  book_id uuid references public.books on delete cascade not null,
  current_chapter integer default 0,
  current_page integer default 0,
  total_read_time integer default 0, -- в секундах
  last_read_at timestamp with time zone default now(),
  completed boolean default false,
  unique(user_id, book_id)
);

-- Таблица ответов на вопросы (для анализа прогресса)
create table if not exists public.quiz_answers (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  book_id uuid references public.books on delete cascade not null,
  question text not null,
  user_answer text not null,
  ai_feedback text,
  score integer, -- 0-100
  created_at timestamp with time zone default now()
);

-- Индексы
create index if not exists books_user_id_idx on public.books(user_id);
create index if not exists reading_progress_user_id_idx on public.reading_progress(user_id);
create index if not exists reading_progress_book_id_idx on public.reading_progress(book_id);
create index if not exists quiz_answers_book_id_idx on public.quiz_answers(book_id);

-- Row Level Security
alter table public.user_profiles enable row level security;
alter table public.books enable row level security;
alter table public.reading_progress enable row level security;
alter table public.quiz_answers enable row level security;

-- Политики для user_profiles
create policy "Users can view own profile" on public.user_profiles
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.user_profiles
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.user_profiles
  for insert with check (auth.uid() = id);

-- Политики для books
create policy "Users can view own books" on public.books
  for select using (auth.uid() = user_id);
create policy "Users can insert own books" on public.books
  for insert with check (auth.uid() = user_id);
create policy "Users can update own books" on public.books
  for update using (auth.uid() = user_id);
create policy "Users can delete own books" on public.books
  for delete using (auth.uid() = user_id);

-- Политики для reading_progress
create policy "Users can view own progress" on public.reading_progress
  for select using (auth.uid() = user_id);
create policy "Users can insert own progress" on public.reading_progress
  for insert with check (auth.uid() = user_id);
create policy "Users can update own progress" on public.reading_progress
  for update using (auth.uid() = user_id);

-- Политики для quiz_answers
create policy "Users can view own answers" on public.quiz_answers
  for select using (auth.uid() = user_id);
create policy "Users can insert own answers" on public.quiz_answers
  for insert with check (auth.uid() = user_id);
