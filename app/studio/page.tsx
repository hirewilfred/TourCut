import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { PasscodeGate } from "@/components/passcode-gate";
import { Studio } from "@/components/studio";
import { StudioFallback, StudioShell } from "@/components/studio-shell";
import { isPasscodeConfigured, isPasscodeRequired, isStudioUnlocked } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Studio — TourCut",
  description: "The TourCut studio desk for commissioning listing films.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <StudioShell>
      <Suspense fallback={<StudioFallback />}>
        <StudioEntry />
      </Suspense>
    </StudioShell>
  );
}

async function StudioEntry() {
  await connection();
  const passcodeRequired = isPasscodeRequired();
  if (passcodeRequired && !(await isStudioUnlocked())) {
    return <PasscodeGate configured={isPasscodeConfigured()} />;
  }
  return <Studio passcodeRequired={passcodeRequired} />;
}
