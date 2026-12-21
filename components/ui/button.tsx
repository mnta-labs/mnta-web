import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[2px] text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--fg)] text-[var(--bg)] border border-[var(--fg)] hover:bg-transparent hover:text-[var(--fg)]",
        outline:
          "border border-[var(--border)] bg-transparent text-[var(--fg)] hover:border-[var(--brand-mark)]",
        ghost: "bg-transparent text-[var(--fg)] hover:bg-[var(--bg-subtle)]",
        danger:
          "border border-[var(--border)] bg-transparent text-[var(--fg)] hover:border-[var(--brand-mark)] hover:text-[var(--brand-mark)]",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-11 px-6 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { buttonVariants };
