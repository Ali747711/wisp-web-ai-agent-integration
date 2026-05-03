import { TaskList } from "./TaskList";

export default function Home() {
  return (
    <main className="page">
      <section className="hero">
        <h1>Task Manager</h1>
        <p>
          A demo of the <code>wisp</code> SDK. Click the bubble in the bottom-right and try things like
          <em> "create a task to call the dentist tomorrow"</em> or <em> "what do I have left?"</em>
        </p>
      </section>

      <TaskList />

      <p className="refresh-hint">
        The agent calls <code>createTask</code>, <code>listTasks</code>, <code>completeTask</code>, and{" "}
        <code>deleteTask</code> on the server. The list refreshes after each agent turn.
      </p>
    </main>
  );
}
