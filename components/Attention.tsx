import Link from "next/link";
import { resolveQuestions } from "@/app/actions.ts";
import { AddRecord } from "@/components/AddRecord.tsx";
import { plural, type Alert } from "@/lib/overview.ts";
import type { Todo } from "@/lib/todos.ts";

const SHOWN = 3;

export function Alerts({ alerts, petId }: { alerts: Alert[]; petId: string }) {
  return (
    <section className="attention alerts">
      <h2>Alerts</h2>
      <ul className="plain">
        {alerts.map((a) => (
          <li key={a.title}>
            <div>
              <h3>{a.title}</h3>
              <p className="small">{a.detail}</p>
            </div>
            <div className="todo-actions">
              <Link className="button quiet" href={`/pets/${petId}/${a.section}`}>
                {a.action}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Gaps in the records that only the owner can fill. */
export function MissingInfo({ todos, petId }: { todos: Todo[]; petId: string }) {
  const rest = todos.slice(SHOWN);
  return (
    <section className="attention">
      <h2>More info needed</h2>
      <ul className="plain">
        {todos.slice(0, SHOWN).map((t) => (
          <TodoItem key={t.title + t.detail} todo={t} petId={petId} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details>
          <summary>
            {plural(rest.length, "more item")}: {rest.map((t) => t.title).join(", ")}
          </summary>
          <ul className="plain">
            {rest.map((t) => (
              <TodoItem key={t.title + t.detail} todo={t} petId={petId} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function TodoItem({ todo, petId }: { todo: Todo; petId: string }) {
  const source = todo.vaccines.length === 0 ? todo.questions.at(-1) : undefined;
  return (
    <li>
      <div>
        <h3>{todo.title}</h3>
        <p className="small">
          {todo.detail}{" "}
          {source?.document_id && (
            <a
              href={`/documents/${source.document_id}/file${source.page ? `#page=${source.page}` : ""}`}
              target="_blank"
            >
              See the record
            </a>
          )}
        </p>
      </div>
      <div className="todo-actions">
        {todo.needs === "certificate" && <AddRecord petId={petId} label="Upload certificate" />}
        {todo.needs === "document" && <AddRecord petId={petId} label="Upload it" />}
        {todo.vaccines.map((v) => (
          <Link key={v} className="button quiet" href={`/pets/${petId}/add?kind=vaccine&title=${encodeURIComponent(v)}`}>
            {todo.vaccines.length === 1 ? "Add date" : `Add ${v} date`}
          </Link>
        ))}
        {todo.vaccines.length === 0 && (
          <form action={resolveQuestions.bind(null, todo.questions.map((q) => q.id))}>
            <button className="quiet">Mark as done</button>
          </form>
        )}
      </div>
    </li>
  );
}
