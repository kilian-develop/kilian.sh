import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[824px] px-6 sm:px-8">
      <div className="border-rule text-ink-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t py-8 font-sans text-sm">
        <span className="mr-auto">© {SITE_NAME}</span>
        <a href="/feed.xml">RSS</a>
        <Link href="/privacy">개인정보처리방침</Link>
      </div>
    </footer>
  );
}
