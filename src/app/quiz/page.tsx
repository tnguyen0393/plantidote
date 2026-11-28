import type { Metadata } from "next";
import Quiz from "@/components/Quiz";
import { SITE_URL } from "@/lib/site";

// TODO(content editor): quiz description is a functional label, not edited copy.
export const metadata: Metadata = {
  title: "Quiz",
  description: "Eleven picture questions, one at a time.",
  alternates: { canonical: `${SITE_URL}/quiz/` },
  openGraph: {
    title: "Quiz",
    description: "Eleven picture questions, one at a time.",
    url: `${SITE_URL}/quiz/`,
  },
};

export default function QuizPage() {
  return <Quiz />;
}
