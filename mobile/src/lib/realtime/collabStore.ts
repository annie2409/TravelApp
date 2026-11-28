import { create } from 'zustand';

import type { Message, PresenceUser, Suggestion } from '@/types/collab';

type TypingUser = { userId: string; name: string };

type CollabState = {
  messages: Message[];
  suggestions: Suggestion[];
  onlineUsers: PresenceUser[];
  typingUsers: TypingUser[];
  commentsRevision: number;
  setMessages: (messages: Message[]) => void;
  addMessage: (msg: Message) => void;
  setSuggestions: (suggestions: Suggestion[]) => void;
  addSuggestion: (s: Suggestion) => void;
  updateSuggestion: (s: Suggestion) => void;
  deleteSuggestion: (id: string) => void;
  setOnlineUsers: (users: PresenceUser[]) => void;
  setTyping: (userId: string, name: string, isTyping: boolean) => void;
  bumpCommentsRevision: () => void;
  reset: () => void;
};

const empty = {
  messages: [] as Message[],
  suggestions: [] as Suggestion[],
  onlineUsers: [] as PresenceUser[],
  typingUsers: [] as TypingUser[],
  commentsRevision: 0,
};

/** Collab slice of web `tripStore` — owned by WS-Collab / realtime. */
export const useCollabStore = create<CollabState>((set) => ({
  ...empty,

  setMessages: (messages) => set({ messages }),
  addMessage: (msg) =>
    set((s) => ({
      messages: s.messages.some((m) => m.id === msg.id)
        ? s.messages
        : [...s.messages, msg],
    })),

  setSuggestions: (suggestions) => set({ suggestions }),
  addSuggestion: (s) =>
    set((st) => ({
      suggestions: st.suggestions.some((x) => x.id === s.id)
        ? st.suggestions
        : [...st.suggestions, s].sort((a, b) => b.score - a.score),
    })),
  updateSuggestion: (s) =>
    set((st) => ({
      suggestions: st.suggestions
        .map((x) => (x.id === s.id ? s : x))
        .sort((a, b) => b.score - a.score),
    })),
  deleteSuggestion: (id) =>
    set((s) => ({ suggestions: s.suggestions.filter((x) => x.id !== id) })),

  setOnlineUsers: (users) => set({ onlineUsers: users }),
  setTyping: (userId, name, isTyping) =>
    set((s) => ({
      typingUsers: isTyping
        ? s.typingUsers.some((t) => t.userId === userId)
          ? s.typingUsers
          : [...s.typingUsers, { userId, name }]
        : s.typingUsers.filter((t) => t.userId !== userId),
    })),

  bumpCommentsRevision: () =>
    set((s) => ({ commentsRevision: s.commentsRevision + 1 })),

  reset: () => set({ ...empty }),
}));
