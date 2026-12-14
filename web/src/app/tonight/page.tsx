import { Shell } from "@/components/Shell";
import { Tonight } from "@/components/tonight/Tonight";

/** The first screen: tonight's dinner for both people, as a decision. */
export default function TonightPage() {
  return (
    <Shell wide>
      <Tonight />
    </Shell>
  );
}
