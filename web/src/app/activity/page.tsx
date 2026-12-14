import { Shell } from "@/components/Shell";
import { Activity } from "@/components/activity/Activity";

/** The activity log: who or what did each thing, and undo. */
export default function ActivityPage() {
  return (
    <Shell wide>
      <Activity />
    </Shell>
  );
}
