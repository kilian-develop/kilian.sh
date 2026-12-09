// 수기로 작성한 타입. Supabase 연결 후 `npx supabase gen types typescript --linked > src/types/database.ts`로 대체할 수 있다.
// 기준: supabase/migrations/20261209000000_init.sql, 20261209000002_tags.sql

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Role = "admin" | "user";
export type PostStatus = "draft" | "published";

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: Role;
  created_at: string;
};

export type Post = {
  id: string;
  slug: string;
  title: string;
  content: Json;
  content_html: string;
  excerpt: string | null;
  cover_image: string | null;
  status: PostStatus;
  published_at: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        Profile,
        Pick<Profile, "id"> & Partial<Omit<Profile, "id">>,
        Partial<Pick<Profile, "display_name" | "avatar_url">>
      >;
      posts: Table<
        Post,
        Pick<Post, "slug" | "title"> & Partial<Omit<Post, "slug" | "title">>
      >;
      comments: Table<
        Comment,
        Pick<Comment, "post_id" | "body"> &
          Partial<Omit<Comment, "post_id" | "body">>
      >;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
