import type { SafetyLabel } from "@/lib/safety-label";

export default function SafetyChip({ label }: { label: SafetyLabel }) {
  return <li className={label.className}>{label.text}</li>;
}
