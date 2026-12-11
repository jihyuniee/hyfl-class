import type { Metadata } from "next";
import SchoolRecord from "./SchoolRecord";
import { form } from "./form";

export const metadata: Metadata = {
  title: form.title,
  robots: { index: false, follow: false },
};

export default function Page() {
  return <SchoolRecord />;
}
