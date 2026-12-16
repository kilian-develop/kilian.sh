import type { Metadata } from "next";
import { getSiteIntro } from "@/lib/site-settings";
import { AboutForm } from "./about-form";
import { getAboutForEdit } from "./queries";
import { SiteIntroForm } from "./site-intro-form";

// Admin pages read the signed-in admin's data for every request, so there is nothing
// to prefetch ahead of a click; navigations wait for the page instead of a skeleton.
export const instant = false;

export const metadata: Metadata = { title: "소개 수정" };

export default async function EditAboutPage() {
  const [about, intro] = await Promise.all([getAboutForEdit(), getSiteIntro()]);
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <h1 className="font-serif text-2xl font-bold">소개 수정</h1>
        <p className="text-ink-3 text-sm">
          저장하면 <code className="font-mono">/about</code> 페이지에 바로
          반영됩니다.
        </p>
      </div>
      <SiteIntroForm initial={intro} />
      <AboutForm initial={about} />
    </div>
  );
}
