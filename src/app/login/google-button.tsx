"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "./actions";

export function GoogleSignInButton({ next }: { next: string | null }) {
  const [isPending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const result = await signInWithGoogle(next);
          if (result?.error) toast.error(result.error);
        })
      }
    >
      {isPending ? "구글로 이동 중..." : "구글로 로그인"}
    </Button>
  );
}
