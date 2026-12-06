import { Suspense } from "react";
import { Session } from "@/components/workout/Session";

export default function WorkoutPage() {
  // The workout id is only known at request time, so it streams in under Suspense.
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <Session />
    </Suspense>
  );
}
