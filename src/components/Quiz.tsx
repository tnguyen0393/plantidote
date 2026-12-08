"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import questions from "@/data/questions.json";
import { canonicalResultUrl } from "@/lib/resolve-v41";
import { score, type AnswerRecord, type TypeRecordV4 } from "@/lib/scorer-v4";
import { answerImage, slugForType } from "@/lib/site";
import types from "@/data/types.json";

type Answer = (typeof questions)[number]["answers"][number];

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
  const [roving, setRoving] = useState(0);
  const question = questions[index];
  const choice = selected[index];
  const isLast = index === questions.length - 1;
  const optional = question.id === "q_air";

  useEffect(() => {
    headingRef.current?.focus();
  }, [index]);

  function showQuestion(nextIndex: number) {
    const id = selected[nextIndex];
    const at = questions[nextIndex].answers.findIndex((answer) => answer.id === id);
    setRoving(at >= 0 ? at : 0);
    setIndex(nextIndex);
  }

  function choose(id: string) {
    setSelected((current) => {
      const next = [...current];
      next[index] = id;
      return next;
    });
    const at = question.answers.findIndex((answer) => answer.id === id);
    if (at >= 0) setRoving(at);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-answer]"),
    );
    const key = event.key;
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const current = buttons.findIndex((button) => button === document.activeElement);
    const start = current >= 0 ? current : roving;
    let next = start;
    if (key === "Home") next = 0;
    else if (key === "End") next = buttons.length - 1;
    else {
      const delta = key === "ArrowDown" || key === "ArrowRight" ? 1 : -1;
      next = (start + delta + buttons.length) % buttons.length;
    }
    setRoving(next);
    buttons[next]?.focus();
  }

  function finish(ids: string[]) {
    const result = score(
      ids,
      [],
      "production",
      answerById,
      types as TypeRecordV4[],
    );
    const slug = slugForType(result.result_type);
    router.push(canonicalResultUrl(slug, ids, 0));
  }

  function goNext() {
    if (!choice) return;
    if (!isLast) {
      showQuestion(index + 1);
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
      showQuestion(index + 1);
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
        role="radiogroup"
        aria-label="Answers"
        onKeyDown={onKeyDown}
      >
        {question.answers.map((answer, answerIndex) => (
          <Choice
            key={answer.id}
            answer={answer}
            image={answerImage(answer.id)}
            pressed={choice === answer.id}
            tabIndex={answerIndex === roving ? 0 : -1}
            onChoose={() => choose(answer.id)}
          />
        ))}
      </div>
      <div className="quiz-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => showQuestion(Math.max(0, index - 1))}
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
  answer,
  image,
  pressed,
  tabIndex,
  onChoose,
}: {
  answer: Answer;
  image: string;
  pressed: boolean;
  tabIndex: number;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      className={image ? "choice" : "choice choice-plain"}
      role="radio"
      data-answer={answer.id}
      aria-checked={pressed}
      tabIndex={tabIndex}
      onClick={onChoose}
    >
      {image ? (
        <img src={image} alt={answer.visual.alt} width={512} height={512} />
      ) : null}
      <span>{answer.label}</span>
    </button>
  );
}
