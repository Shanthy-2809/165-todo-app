import { defineStore } from 'pinia';
import type { LoginForm, User } from '../interfaces';
import router from '@/router';
import {
  createUser,
  fetchCurrentUser,
  updateCurrentUser,
  deleteCurrentUser,
  login
} from '../services';

interface ResponseData {
  user?: User;
  token?: string; // Ensure token is explicitly defined
  message?: string;
}

interface UserState {
  currentUser: User | null;
  token: string;
}

export const useUser = defineStore('user', {
  state: (): UserState => ({
    currentUser: null,
    token: ''
  }),
  getters: {
    isAuthenticated(state): boolean | null {
      if (state.currentUser && state.token) {
        return true;
      } else if (!state.currentUser || !state.token) {
        return false;
      } else {
        return null;
      }
    }
  },
  actions: {
    async login({ email, password }: { email: string; password: string }): Promise<ResponseData> {
      const response: ResponseData = await login({ email, password });
      if ('user' in response && response.user) {
        this.currentUser = response.user as User;
      }
      if ('token' in response && response.token) {
        this.token = response.token;
      }

      // token and user are saved in the browser by the "persist" option below
      router.push('/');

      return response; // Ensure the function returns a value
    },
    logout() {
      this.currentUser = null;
      this.token = '';
      //router.push('/login'); // not always working, below a workaround
      window.location.href = '/';
    },
    async createUser(userForm: LoginForm) {
      if (!this.currentUser) {
        await createUser(userForm);
      }
    },
    async deleteUser() {
      await deleteCurrentUser().then(() => {
        this.currentUser = null;
        this.token = '';
        router.push({ path: '/login' });
      });
    },
    async updateUser(userForm: User) {
      if (this.currentUser) {
        const response: ResponseData = await updateCurrentUser(userForm);
        if ('user' in response && response.user) {
          this.currentUser = response.user as User;
        }
      }
    },
    async fetchUser() {
      const response = await fetchCurrentUser();
      if (response === null) {
        this.currentUser = null;
      } else if ('user' in response && response.user) {
        this.currentUser = response.user as User;
      }
    }
  },
  persist: {
    storage: localStorage,
    pick: ['currentUser', 'token']
  }
});
