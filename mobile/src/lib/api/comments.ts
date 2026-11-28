import { result } from '@/lib/api/result';
import { getSupabase } from '@/lib/supabase';
import type { CommentKind, TripComment, UnreadCommentRow } from '@/types/collab';

const commentTarget = (kind: CommentKind) =>
  kind === 'activity' ? 'itemId' : 'suggestionId';

/** Mobile parity with web `supabaseCommentsApi`. */
export const commentsApi = {
  unread: (tripId: string) =>
    result<UnreadCommentRow[]>(
      getSupabase().rpc('unread_trip_comments', { trip_id: tripId })
    ),

  markRead: (commentId: string) =>
    result(
      getSupabase().rpc('mark_trip_comments_read', { comment_id: commentId })
    ),

  list: async (tripId: string, kind: CommentKind, targetId: string) => {
    const { data } = await result(
      getSupabase()
        .from('trip_comments')
        .select('id,content,createdAt,user:users(id,name)')
        .eq('tripId', tripId)
        .eq(commentTarget(kind), targetId)
        .order('createdAt', { ascending: false })
        .order('id', { ascending: false })
        .limit(100)
        .returns<TripComment[]>()
    );
    return { data: data.reverse() };
  },

  create: (tripId: string, kind: CommentKind, targetId: string, content: string) =>
    result(
      getSupabase()
        .from('trip_comments')
        .insert({
          tripId,
          [commentTarget(kind)]: targetId,
          content,
        })
    ),
};
