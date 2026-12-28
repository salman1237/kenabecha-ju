import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center text-center leading-[1.15] font-semibold whitespace-nowrap select-none transition-[background-color,color,box-shadow,transform] duration-150 ease-snap active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-sunk disabled:text-ink2 disabled:shadow-none disabled:active:scale-100 aria-disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        /** The one main action of a page. */
        default: "bg-flower text-on-flower hover:bg-press",
        outline:
          "bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--ctl)] hover:shadow-[inset_0_0_0_2px_var(--ink)] aria-expanded:shadow-[inset_0_0_0_2px_var(--ink)]",
        /** Icons in a row, with a thinner edge. */
        edge: "bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--line)] hover:bg-sunk aria-expanded:bg-sunk",
        secondary: "bg-sunk text-ink hover:bg-line",
        ghost: "bg-transparent text-ink hover:bg-sunk aria-expanded:bg-sunk",
        ink: "bg-ink text-page hover:bg-ink/90",
        destructive: "bg-brick-soft text-brick hover:shadow-[inset_0_0_0_1.5px_var(--brick)]",
        link: "text-flower-ink underline decoration-[1.5px] underline-offset-4 hover:decoration-[2.5px]",
      },
      size: {
        default: "min-h-[50px] gap-[9px] rounded-lg px-5 pt-0.5 text-base",
        lg: "min-h-[58px] gap-2.5 rounded-xl px-7 pt-0.5 text-lg",
        sm: "min-h-11 gap-[7px] rounded-md px-[15px] pt-0.5 text-base",
        icon: "size-[46px] rounded-md",
        "icon-sm": "size-11 rounded-md",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

function Button({
  className,
  variant,
  size,
  loading = false,
  loadingText,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and blocks a second press. */
    loading?: boolean;
    loadingText?: React.ReactNode;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      // Without aria-busy a screen reader only says "unavailable".
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {loading && <LoaderCircle className="animate-turn" aria-hidden="true" />}
      {loading && loadingText ? loadingText : children}
    </ButtonPrimitive>
  );
}

/** A link that looks like a button. It stays a link, for screen readers and for "open in a new tab". */
function ButtonLink({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return <Link data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, ButtonLink, buttonVariants };
