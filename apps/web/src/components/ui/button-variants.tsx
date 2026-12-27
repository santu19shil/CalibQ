import { cn } from "../../lib/utils";

export function buttonVariants(
  options: {
    primary?: boolean;
    secondary?: boolean;
    disabled?: boolean;
    size?: "sm" | "lg";
  } = {}
) {
  const { primary = false, secondary = false, disabled = false, size = "sm" } = options;
  const variants = {
    primary: "bg-primary text-primary-foreground hover:bg-primary/90",
    secondary: "bg-secondary text-secondary-hover hover:bg-secondary/90",
    disabled: "opacity-50 cursor-not-allowed pointer-events-disabled",
  };
  const sizes = {
    sm: "h-8 px-3 text-sm",
    lg: "h-10 px-6 text-lg",
  };

  const primaryClass = variants.primary;
  const secondaryClass = variants.secondary;
  const disabledClass = variants.disabled;
  const sizeClass = sizes[size];

  if (primary) {
    return `${primaryClass} ${disabledClass} ${sizeClass}`;
  }
  if (secondary) {
    return `${secondaryClass} ${disabledClass} ${sizeClass}`;
  }
  return `${disabledClass} ${sizeClass}`;
}
