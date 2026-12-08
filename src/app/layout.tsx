import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mactan Pickleball Club — Court Booking & Open Play",
  description:
    "Reserve private pickleball courts, join Open Play or Coaching sessions, and manage club operations at Mactan Pickleball Club (Cebu, UTC+8).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
