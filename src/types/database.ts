// 수기로 작성한 타입. Supabase 연결 후 `npx supabase gen types typescript --linked > src/types/database.ts`로 대체할 수 있다.
// 기준: supabase/migrations/20261209000000_init.sql, 20261209000002_tags.sql, 20261209000003_comment_replies.sql, 20261209000004_post_series.sql, 20261210000002_site_settings.sql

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
  /** Series name; posts with the same name form one series. */
  series: string | null;
  /** Position in the series; null sorts after numbered posts, by publish date. */
  series_order: number | null;
  created_at: string;
  updated_at: string;
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  /** null for a top-level comment; replies only go one level deep. */
  parent_id: string | null;
  /** Empty once deleted_at is set (kept only so its replies stay attached). */
  body: string;
  deleted_at: string | null;
  /** Set by the database when the author changes the text. */
  edited_at: string | null;
  created_at: string;
};

export type SiteSettings = {
  id: number;
  intro: string;
  updated_at: string;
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
        Pick<Comment, "post_id" | "body"> & Partial<Pick<Comment, "parent_id">>,
        Pick<Comment, "body">
      >;
      site_settings: Table<
        SiteSettings,
        Pick<SiteSettings, "intro"> & Partial<Pick<SiteSettings, "id">>,
        Partial<Pick<SiteSettings, "intro">>
      >;
    };
    Views: Record<never, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      delete_comment: { Args: { comment_id: string }; Returns: undefined };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
