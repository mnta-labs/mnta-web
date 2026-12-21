import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "auto" | "light" | "dark";
  className?: string;
  priority?: boolean;
}

/**
 * Logo MNTA:
 * - "auto": navy pada mode terang, putih pada mode gelap
 * - "light": selalu putih (untuk latar gelap permanen seperti footer/section dark)
 * - "dark": selalu navy (untuk latar terang permanen)
 */
export function BrandLogo({ variant = "auto", className, priority = false }: BrandLogoProps) {
  if (variant === "light") {
    return (
      <Image
        src="/brand/mnta-logo-white.png"
        alt="MNTA"
        width={120}
        height={62}
        priority={priority}
        className={cn("h-7 w-auto object-contain", className)}
      />
    );
  }

  if (variant === "dark") {
    return (
      <Image
        src="/brand/mnta-logo-navy.png"
        alt="MNTA"
        width={120}
        height={62}
        priority={priority}
        className={cn("h-7 w-auto object-contain", className)}
      />
    );
  }

  return (
    <>
      <Image
        src="/brand/mnta-logo-navy.png"
        alt="MNTA"
        width={120}
        height={62}
        priority={priority}
        className={cn("h-7 w-auto object-contain dark:hidden", className)}
      />
      <Image
        src="/brand/mnta-logo-white.png"
        alt="MNTA"
        width={120}
        height={62}
        priority={priority}
        className={cn("hidden h-7 w-auto object-contain dark:block", className)}
      />
    </>
  );
}
