import bank from "../../../../docs/semester-1-question-bank.md?raw";
import { choicesFor } from "./choices";

export const subjects = [
  "Law of Crime",
  "Family Law I",
  "Constitutional Law I",
  "Law of Contract",
  "Environmental Law",
];

export const cards = bank
  .split(/^## Set \d+$/m)
  .slice(1)
  .flatMap((section, setIndex) =>
    section
      .split("\n")
      .filter((line) => /^\| L10[1-5]-\d\d \|/.test(line))
      .map((line, index) => {
        const [, id, topic, question, response, source] = line
          .split("|")
          .map((value) => value.trim());
        const citationStart = response.indexOf("**");
        return {
          id,
          set: setIndex + 1,
          subject: subjects[Number(id[3]) - 1],
          topic,
          question,
          choices: choicesFor(id, index),
          answer:
            citationStart < 0
              ? response
              : response.slice(0, citationStart).trim(),
          citation:
            citationStart < 0
              ? ""
              : response.slice(citationStart).replaceAll("**", ""),
          sourceUrl: source?.match(/^<(https:\/\/[^\s<>]+)>$/)?.[1],
        };
      }),
  );

export const sets = [...new Set(cards.map((card) => card.set))];
