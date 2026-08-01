import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "ChitChatter — Live2D AI Companion",
  description:
    "An adaptive, emotionally present Live2D AI companion powered by Groq AI (Llama 3.3), ElevenLabs voice synthesis, and Live2D Cubism SDK.",
  keywords: ["AI companion", "Live2D", "Miku", "voice chat", "Groq"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Extend under the notch / rounded corners; safe-area insets handle padding.
  viewportFit: "cover",
  themeColor: "#020617",
};

// Applies the persisted accent theme before first paint to avoid a flash of the
// wrong palette (FOUC). Mirrors lib/theme.ts (STORAGE_KEY, valid ids, default).
const themeBootScript = `
(function(){
  try {
    var t = localStorage.getItem('chitchatter_theme');
    var valid = ['aurora','nebula','blossom','mint'];
    document.documentElement.dataset.theme = valid.indexOf(t) !== -1 ? t : 'aurora';
  } catch (e) {
    document.documentElement.dataset.theme = 'aurora';
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="aurora" className={`${inter.variable} h-full`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="h-full bg-slate-950 text-slate-100 antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
