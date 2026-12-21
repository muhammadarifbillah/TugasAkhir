import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Read-only status checkbox used by the design plan (no form state of its own). */
function Checkbox({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn(
        "size-3.5 shrink-0 rounded-xs accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      {...props}
    />
  );
}

export { Checkbox };
