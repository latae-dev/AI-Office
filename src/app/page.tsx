import type { ReactElement } from "react";
import { OfficeExperience } from "@/components/office/office-experience";

export default function Home(): ReactElement {
  return (
    <main className="h-full">
      <OfficeExperience />
    </main>
  );
}
