import type { ReactNode } from "react";
import "./instagram.css";

export default function InstagramLayout({ children }: { children: ReactNode }) {
  return <div className="ig-suite">{children}</div>;
}
