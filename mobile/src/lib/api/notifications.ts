import { result } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type { Notification } from '@/types/notification';

/** Mobile parity with web `supabaseNotificationsApi`. */
export const notificationsApi = {
  list: async () => {
    const unread: Notification[] = [];
    const pageSize = 500;
    let page: Notification[];
    do {
      const response = await result(
        getSupabase()
          .from('notifications')
          .select('*')
          .eq('read', false)
          .order('createdAt', { ascending: false })
          .order('id', { ascending: false })
          .range(unread.length, unread.length + pageSize - 1)
          .returns<Notification[]>()
      );
      page = response.data;
      unread.push(...page);
    } while (page.length === pageSize);

    const recent = await result(
      getSupabase()
        .from('notifications')
        .select('*')
        .eq('read', true)
        .order('createdAt', { ascending: false })
        .limit(50)
        .returns<Notification[]>()
    );

    return {
      data: [...unread, ...recent.data].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      ),
    };
  },

  readAll: () =>
    result(
      getSupabase()
        .from('notifications')
        .update({ read: true })
        .eq('read', false)
    ),

  read: (id: string) =>
    result(
      getSupabase()
        .from('notifications')
        .update({ read: true })
        .eq('id', id)
    ),
};
