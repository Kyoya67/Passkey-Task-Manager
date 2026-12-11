import TodoCard from './TodoCard';

export default function TodoBoard({
  todos,
  goals,
  draggedTodo,
  onRecordCompleted,
  onDragStart,
  onDrop,
  onEdit,
  onDelete,
  onStatusChange,
  onCompletionEdit,
  message,
}) {
  return (
    <section className="panel list-panel">
      <div className="list-header">
        <div>
          <p className="eyebrow">YOUR LIST</p>
          <h2>タスクボード</h2>
        </div>
        <button className="button primary" type="button" onClick={onRecordCompleted}>
          完了を記録
        </button>
      </div>
      <div id="todo-list" className="todo-list">
        {todos.map((todo) => (
          <TodoCard
            key={todo.id}
            todo={todo}
            goalName={goals.find((goal) => goal.id === todo.goalId)?.name}
            draggedTodo={draggedTodo}
            onDragStart={onDragStart}
            onDrop={onDrop}
            onEdit={onEdit}
            onDelete={onDelete}
            onStatusChange={onStatusChange}
            onCompletionEdit={onCompletionEdit}
          />
        ))}
      </div>
      <p id="message" role="status">
        {message}
      </p>
    </section>
  );
}
