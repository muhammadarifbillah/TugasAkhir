import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,border-color,opacity,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(240_220_173/0.35),0_8px_20px_-8px_rgb(17_34_80/0.35)] hover:bg-[#1C3163] active:translate-y-px dark:shadow-[inset_0_1px_0_rgb(245_240_234/0.35),0_8px_22px_-8px_rgb(10_21_51/0.68)] dark:hover:bg-[#F0DCAD]",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-[#3B507D]/36 bg-card/85 text-foreground hover:border-[#112250] hover:bg-[#EAE2D7]/80 dark:border-[#67779B]/45 dark:bg-transparent dark:hover:border-[#E0C58E] dark:hover:bg-[#1C3163]",
        secondary: "border border-[#3B507D]/18 bg-secondary text-secondary-foreground hover:bg-[#E0C58E]/35 dark:border-[#67779B]/28 dark:hover:bg-[#3B507D]/70",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        success: "bg-success text-success-foreground hover:opacity-90",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-11 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };