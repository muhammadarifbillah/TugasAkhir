import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Read-only status checkbox used by the design plan (no form state of its own). */
function Checkbox({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type="checkbox"
      className={cn("size-3.5 shrink-0 accent-primary", className)}
      {...props}
    />
  );
}

export { Checkbox };
