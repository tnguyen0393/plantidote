"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import questions from "@/data/questions.json";
import { answerImage, slugForType } from "@/lib/site";
import { score, type AnswerRecord, type TypeRecord } from "@/lib/scorer";
import types from "@/data/types.json";

type Question = (typeof questions)[number];
type Answer = Question["answers"][number];

const answerById: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) {
    answerById[answer.id] = answer as AnswerRecord;
  }
}

export default function Quiz() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<(string | null)[]>(() =>
    questions.map(() => null),
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const question = questions[index];
  const choice = selected[index];
  const isLast = index === questions.length - 1;
  const optional = question.id === "q_air";

  useEffect(() => {
    headingRef.current?.focus();
  }, [index]);

  function choose(id: string) {
    setSelected((current) => {
      const next = [...current];
      next[index] = id;
      return next;
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-answer]"),
    );
    const current = buttons.findIndex((button) => button === document.activeElement);
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
      return;
    }
    event.preventDefault();
    const delta = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
    const next = buttons[(current + delta + buttons.length) % buttons.length];
    next?.focus();
  }

  function finish(ids: string[]) {
    const result = score(
      ids,
      [],
      "production",
      answerById,
      types as TypeRecord[],
    );
    const slug = slugForType(result.result_type);
    router.push(`/result/${slug}/?a=${ids.join(",")}`);
  }

  function goNext() {
    if (!choice) return;
    if (!isLast) {
      setIndex((n) => n + 1);
      return;
    }
    const ids = selected.map((id, i) => id ?? (questions[i].id === "q_air" ? "a_air_skip" : null));
    if (ids.some((id) => !id)) return;
    finish(ids as string[]);
  }

  function skipAir() {
    choose("a_air_skip");
    const ids = selected.map((id, i) => (i === index ? "a_air_skip" : id));
    if (ids.some((id) => !id)) {
      setIndex((n) => n + 1);
      return;
    }
    finish(ids as string[]);
  }

  return (
    <main className="wrap quiz" id="content">
      <p className="kicker">Question {index + 1} of {questions.length}</p>
      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-valuenow={index + 1}
        aria-label="Quiz progress"
      >
        <div
          className="progress-fill"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>
      <h1 ref={headingRef} tabIndex={-1}>
        {question.prompt}
      </h1>
      <div
        className="choices"
        role="group"
        aria-label="Answers"
        onKeyDown={onKeyDown}
      >
        {question.answers.map((answer) => (
          <Choice
            key={answer.id}
            question={question}
            answer={answer}
            pressed={choice === answer.id}
            onChoose={() => choose(answer.id)}
          />
        ))}
      </div>
      <div className="quiz-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setIndex((n) => Math.max(0, n - 1))}
          disabled={index === 0}
        >
          Back
        </button>
        {optional ? (
          <button type="button" className="btn btn-ghost" onClick={skipAir}>
            Skip
          </button>
        ) : null}
        <button
          type="button"
          className="btn"
          onClick={goNext}
          disabled={!choice}
        >
          {isLast ? "See plants" : "Next"}
        </button>
      </div>
    </main>
  );
}

function Choice({
  question,
  answer,
  pressed,
  onChoose,
}: {
  question: Question;
  answer: Answer;
  pressed: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      className="choice"
      data-answer={answer.id}
      aria-pressed={pressed}
      onClick={onChoose}
    >
      <img
        src={answerImage(question.id, answer.id)}
        alt={answer.visual.alt}
        width={512}
        height={512}
      />
      <span>{answer.label}</span>
    </button>
  );
}
