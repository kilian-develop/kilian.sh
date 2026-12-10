import { cn } from "@/lib/utils";

/** A grey placeholder block that pulses while content loads (still under reduced motion). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      data-skeleton
      className={cn("bg-muted rounded-md motion-safe:animate-pulse", className)}
    />
  );
}

function Loading({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-label="불러오는 중" className={className}>
      {children}
    </div>
  );
}

/** A heading and a few rows, for lists and forms (admin screens). */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Loading className="grid gap-6">
      <Skeleton className="h-8 w-40" />
      <div className="grid gap-4">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={cn("h-5", i % 2 ? "w-2/3" : "w-5/6")} />
        ))}
      </div>
    </Loading>
  );
}

/** A post's shape: title, date line, then paragraphs. */
export function PostSkeleton() {
  return (
    <Loading className="max-w-measure grid gap-4">
      <Skeleton className="h-9 w-4/5" />
      <Skeleton className="mb-8 h-4 w-40" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className={cn("h-4", i === 5 ? "w-1/2" : "w-full")} />
      ))}
    </Loading>
  );
}
