import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InstaShot — AI Headshot Cropper",
  description:
    "Upload a portrait photo, preview an AI-suggested headshot crop, fine-tune interactively, and export cleanly in your browser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}
