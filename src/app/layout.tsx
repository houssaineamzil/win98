import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@/ui/styles/global.scss";

export const metadata: Metadata = {
  title: "Windows 98",
  description: "Created by Houssaine Amzil",
};

const RootLayout = ({ children }: { readonly children: ReactNode }) => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default RootLayout;
