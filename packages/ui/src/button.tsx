import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@utils/index";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-50 shadow-sm hover:bg-primary-600 active:bg-primary-700",
        gradient:
          "bg-gradient-to-r from-primary-500 via-primary-600 to-secondary-600 text-white shadow-lg shadow-primary-500/25 hover:shadow-primary-500/40 hover:brightness-110 active:brightness-95",
        black:
          "bg-black text-neutral-100 border border-white/10 shadow-lg hover:bg-neutral-900 hover:border-white/20 hover:text-white hover:scale-[1.01] active:scale-[0.99] active:bg-neutral-950",
        secondary:
          "bg-surface text-neutral-100 border border-border hover:bg-neutral-800 hover:border-border-hover",
        outline:
          "border border-border bg-transparent text-neutral-100 hover:bg-surface hover:border-border-hover",
        ghost: "text-neutral-300 hover:bg-surface hover:text-neutral-100",
        link: "text-primary-400 underline-offset-4 hover:underline",
        danger:
          "bg-danger text-danger-50 shadow-sm hover:bg-danger-600 active:bg-danger-700",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-12 rounded-lg px-8 text-base",
        xl: "h-14 rounded-xl px-10 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
