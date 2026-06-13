"use client";
import { usePathname } from "next/navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === "/login";
  return (
    <div className={isLogin ? "" : "md:ml-[260px] pt-14 md:pt-0 pb-16 md:pb-0"}>
      {children}
    </div>
  );
}
