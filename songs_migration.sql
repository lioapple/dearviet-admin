-- Cuốn album nhạc chung - Dear Việt
-- Chạy trên Supabase SQL Editor

create table if not exists public.songs (
  id uuid default gen_random_uuid() primary key,
  url text not null,
  title text not null,
  artist text,
  added_by text check (added_by in ('admin', 'viet')) default 'admin',
  added_at timestamptz default now(),
  year int default 2027
);

alter table public.songs enable row level security;

-- Mở toàn quyền CRUD cho anon (trang cá nhân, admin dùng cùng anon key)
create policy "songs_select_all" on public.songs for select using (true);
create policy "songs_insert_all" on public.songs for insert with check (true);
create policy "songs_update_all" on public.songs for update using (true);
create policy "songs_delete_all" on public.songs for delete using (true);

-- Thêm cột song_id vào bảng letters (mỗi thư gắn tối đa 1 bài)
alter table public.letters add column if not exists song_id uuid references public.songs(id);
