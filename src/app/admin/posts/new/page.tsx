import type { Metadata } from "next";
import { PostForm } from "./post-form";

export const metadata: Metadata = { title: "새 글" };

export default function NewPostPage() {
  return (
    <div className="grid gap-6">
      <h1 className="font-serif text-2xl font-bold">새 글</h1>
      <PostForm />
    </div>
  );
}
