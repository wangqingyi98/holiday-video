import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Wonderpost | A personal Christmas video from Santa",
  description: "Preview a Christmas message that celebrates your child by name. A personalized Santa video and printable Nice List certificate for $4.99.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
