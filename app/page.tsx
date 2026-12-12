import { Suspense } from "react";
import { connection } from "next/server";
import { PasscodeGate } from "@/components/passcode-gate";
import { Studio } from "@/components/studio";
import { StudioFallback, StudioShell } from "@/components/studio-shell";
import { isPasscodeRequired, isStudioUnlocked } from "@/lib/auth";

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
    return <PasscodeGate />;
  }
  return <Studio passcodeRequired={passcodeRequired} />;
}
