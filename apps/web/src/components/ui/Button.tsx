import { forwardRef, type ButtonHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";
import { motion } from "framer-motion";
import { pressable } from "@/lib/motion";

/**
 * Button soft pill ala FinFlow: min tinggi 44px di semua ukuran, hover
 * naik 1px, tekan mengecil halus (pressable). Primary memakai lime,
 * aksen tunggal untuk momen penting, dengan teks gelap onbright.
 * Variant: primary / secondary / ghost / danger.
 */
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd" | "onAnimationIteration"
  > {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClass: Record<Variant, string> = {
  primary: "bg-lime text-onbright hover:bg-accent-strong",
  secondary: "bg-lime-soft text-accent-text hover:bg-accent-soft",
  ghost: "bg-surface text-text-primary hover:bg-surface-sunken",
  danger: "bg-coral text-onbright hover:bg-danger",
};

const sizeClass: Record<Size, string> = {
  sm: "h-11 px-5 text-sm",
  md: "h-11 px-6 text-[15px]",
  lg: "h-13 px-8 text-[15px]",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", loading = false, disabled, type = "button", className = "", children, ...rest }, ref) => {
    const isDisabled = disabled || loading;
    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        whileTap={isDisabled ? undefined : pressable.whileTap}
        transition={pressable.transition}
        className={`soft-button inline-flex items-center justify-center gap-2 font-bold
          ${variantClass[variant]} ${sizeClass[size]}
          ${isDisabled ? "cursor-not-allowed opacity-45 shadow-none" : "cursor-pointer"}
          focus-visible:outline-3 focus-visible:outline-focus focus-visible:outline-offset-2
          ${className}`}
        {...rest}
      >
        {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
        {children}
      </motion.button>
    );
  },
);
Button.displayName = "Button";
