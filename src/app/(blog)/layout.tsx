import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function BlogLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col font-serif">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[824px] flex-1 px-6 pt-14 pb-28 sm:px-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
