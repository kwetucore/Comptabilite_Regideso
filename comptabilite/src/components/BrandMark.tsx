type Props = {
  size?: "sm" | "md" | "lg";
  on?: "light" | "dark";
  className?: string;
};

const BOX: Record<NonNullable<Props["size"]>, string> = {
  sm: "h-9 w-9 p-1",
  md: "h-10 w-10 p-1.5",
  lg: "h-12 w-12 p-1.5",
};

/**
 * Sur fond clair, le pictogramme se pose directement : ni pastille ni liseré, pour qu'il
 * se fonde dans l'en-tête blanc. Sur marine, la pastille blanche reste nécessaire.
 */
const PLATE: Record<NonNullable<Props["on"]>, string> = {
  light: "dark:rounded-[10px] dark:bg-white dark:ring-1 dark:ring-white/20 dark:shadow-[0_1px_3px_rgba(6,25,43,0.3)]",
  dark: "rounded-[10px] bg-white ring-1 ring-white/20 shadow-[0_1px_3px_rgba(6,25,43,0.3)] dark:rounded-[10px] dark:bg-white dark:ring-1 dark:ring-white/20 dark:shadow-[0_1px_3px_rgba(6,25,43,0.3)]",
};

/** Pictogramme REGIDESO seul (sans mot-symbole), posé sur une pastille blanche. */
export default function BrandMark({ size = "md", on = "light", className = "" }: Props) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${BOX[size]} ${PLATE[on]} ${className}`}
    >
      <img src="/regideso-mark.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
    </span>
  );
}
