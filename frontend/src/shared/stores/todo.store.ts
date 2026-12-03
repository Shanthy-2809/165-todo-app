import { defineStore } from 'pinia';
import type { Todo, TodoForm, TodoUpdateForm } from '../interfaces';
import { createTodo, deleteTodo, fetchAllTodo, fetchSearchTodo, updateTodo } from '../services';
import type { ResponseData } from '../helpers';

interface ResponseTodoData {
  id: number | string;
  date: string;
  text: string;
  completed: boolean;
  message?: string;
}

interface TodoState {
  allTodo: Todo[] | null;
  loading: boolean | false;
}

export const useTodo = defineStore('todo', {
  state: (): TodoState => ({
    allTodo: null,
    loading: false
  }),
  actions: {
    async createTodo(todoForm: TodoForm) {
      this.loading = true;
      try {
        const response: ResponseData = await createTodo(todoForm);
      const todoResponse = response as unknown as ResponseTodoData;
      // normalize response to Todo (convert date string to Date)
      const todo: Todo = {
        id: todoResponse.id,
        date: new Date(todoResponse.date),
        text: todoResponse.text,
        completed: todoResponse.completed
      };
      // ajoute le todo dans le tableau
      if (this.allTodo) {
        this.allTodo.push(todo);
        this.allTodo = this.allTodo.sort(
          (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        );
      }
      } finally {
        this.loading = false;
      }
    },
    async updateTodo(id: number | string, todoForm: TodoUpdateForm) {
      await updateTodo(id, todoForm).then((response: ResponseData) => {
        const todoResponse = response as unknown as ResponseTodoData;
        if (this.allTodo) {
          // mets à jour le todo dans le tableau
          this.allTodo = this.allTodo.map((todo) =>
            String(todo.id) === String(todoResponse.id)
              ? {
                  ...todo,
                  id: todoResponse.id,
                  date: new Date(todoResponse.date),
                  text: todoResponse.text,
                  completed: todoResponse.completed
                }
              : todo
          );
        }
      });
    },
    async deleteTodo(id: number | string) {
      await deleteTodo(id).then((response: ResponseData) => {
        const todoResponse = response as unknown as ResponseTodoData;
        if (this.allTodo) {
          // supprime le todo du tableau
          this.allTodo = this.allTodo.filter((todo) => String(todo.id) !== String(todoResponse.id));
        }
      });
    },
    async fetchAllTodo() {
      this.loading = true;
      try {
        this.allTodo = await fetchAllTodo();
      } finally {
        this.loading = false;
      }
    },
    async fetchSearchTodo(query: string) {
      this.loading = true;
      try {
        this.allTodo = (await fetchSearchTodo(query)) || [];
      } finally {
        this.loading = false;
      }
    }
  }
});
