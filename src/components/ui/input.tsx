import * as React from "react"
import { cn } from "@/lib/utils"
import { mergeRefs, useAutoFocus } from "@/lib/focus"

function Input({ className, type, ref, autoFocus, ...props }: React.ComponentProps<"input">) {
  const f = useAutoFocus<HTMLInputElement>(autoFocus)
  return (
    <input
      type={type}
      ref={mergeRefs(ref, f.ref)}
      autoFocus={f.autoFocus}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-xl border border-input bg-card-raised px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none  file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        "focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/10",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
