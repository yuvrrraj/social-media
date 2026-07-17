-- Users
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  firebase_uid text unique not null,
  username text unique not null,
  email text unique not null,
  name text,
  bio text,
  avatar text,
  cover_image text,
  is_verified boolean default false,
  created_at timestamptz default now()
);

-- Posts
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  caption text,
  images text[],
  likes int default 0,
  hashtags text[],
  location text,
  is_archived boolean default false,
  created_at timestamptz default now()
);
create index if not exists posts_user_id_idx on posts(user_id);
create index if not exists posts_created_at_idx on posts(created_at desc);

-- Reels
create table if not exists reels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  video_url text not null,
  thumbnail_url text,
  caption text,
  likes int default 0,
  views int default 0,
  hashtags text[],
  duration int,
  created_at timestamptz default now()
);

-- Comments
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null,
  user_id uuid references users(id) on delete cascade,
  text text not null,
  likes int default 0,
  parent_id uuid references comments(id) on delete cascade,
  created_at timestamptz default now()
);

-- Followers
create table if not exists followers (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid references users(id) on delete cascade,
  following_id uuid references users(id) on delete cascade,
  created_at timestamptz default now(),
  unique(follower_id, following_id)
);

-- Stories
create table if not exists stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  media_url text not null,
  media_type text check(media_type in ('image','video')) default 'image',
  expires_at timestamptz default (now() + interval '24 hours'),
  created_at timestamptz default now()
);

-- Chats
create table if not exists chats (
  id uuid primary key default gen_random_uuid(),
  participants uuid[],
  created_at timestamptz default now()
);

-- Messages
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid references chats(id) on delete cascade,
  sender_id uuid references users(id) on delete cascade,
  text text,
  media_url text,
  seen boolean default false,
  created_at timestamptz default now()
);
create index if not exists messages_chat_id_idx on messages(chat_id, created_at desc);

-- Notifications
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  from_user_id uuid references users(id) on delete cascade,
  type text check(type in ('like','comment','follow','mention','message')) not null,
  post_id uuid,
  read boolean default false,
  created_at timestamptz default now()
);
create index if not exists notifications_user_id_idx on notifications(user_id, read, created_at desc);

-- Saved Posts
create table if not exists saved_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  post_id uuid references posts(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, post_id)
);

-- Hashtags
create table if not exists hashtags (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  post_count int default 0
);

-- Post Likes (junction)
create table if not exists post_likes (
  user_id uuid references users(id) on delete cascade,
  post_id uuid references posts(id) on delete cascade,
  created_at timestamptz default now(),
  primary key(user_id, post_id)
);
