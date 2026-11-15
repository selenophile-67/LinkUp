import { useMemo } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { avatarUrl, notificationIcon, timeAgo, cn } from '../lib/utils';
import { toastSuccess, toastError } from '../store/ui';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingBlock,
  PageTabs,
} from '../components/ui';
import { PageContainer, PageHeader } from '../components/layout';
import { useState } from 'react';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'connections', label: 'Connections' },
  { key: 'reactions', label: 'Reactions' },
  { key: 'comments', label: 'Comments' },
  { key: 'messages', label: 'Messages' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'events', label: 'Events' },
];

export default function Notifications() {
  const [filter, setFilter] = useState('all');
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const query = useInfiniteQuery({
    queryKey: ['notifications', filter],
    queryFn: ({ pageParam = 1 }) =>
      api.get(`/notifications?filter=${filter}&page=${pageParam}&limit=20`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.page || 1) + 1 : undefined),
  });

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.data) || [], [query.data]);
  const meta = query.data?.pages[0]?.meta;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
  };

  const markRead = useMutation({
    mutationFn: (id) => api.post(`/notifications/${id}/read`),
    onSuccess: invalidate,
  });

  const markAll = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      toastSuccess('All notifications marked as read');
      invalidate();
    },
    onError: (err) => toastError(err.message),
  });

  const remove = useMutation({
    mutationFn: (id) => api.del(`/notifications/${id}`),
    onSuccess: () => {
      toastSuccess('Notification removed');
      invalidate();
    },
    onError: (err) => toastError(err.message),
  });

  const open = (n) => {
    if (!n.read) markRead.mutate(n._id);
    if (n.link) navigate(n.link);
  };

  return (
    <PageContainer size="md">
      <PageHeader
        title="Notifications"
        description={meta?.unreadCount ? `${meta.unreadCount} unread notification${meta.unreadCount === 1 ? '' : 's'}` : 'You are all caught up'}
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={CheckCheck}
            onClick={() => markAll.mutate()}
            disabled={!meta?.unreadCount || markAll.isPending}
          >
            Mark all read
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-line px-2">
          <PageTabs tabs={FILTERS} value={filter} onChange={setFilter} />
        </div>

        {query.isLoading ? (
          <LoadingBlock label="Loading notifications" />
        ) : query.isError ? (
          <ErrorState message="We couldn't load your notifications." onRetry={query.refetch} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications here"
            description="When people connect, react, comment or message you, it will show up in this feed."
          />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((n) => (
              <li key={n._id}>
                <div
                  className={cn(
                    'group flex cursor-pointer items-start gap-3 px-4 py-3.5 transition hover:bg-canvas/70 sm:px-5',
                    !n.read && 'bg-brand-50/60'
                  )}
                  onClick={() => open(n)}
                >
                  <span className="relative shrink-0">
                    {n.actor ? (
                      <Avatar
                        src={avatarUrl(n.actor.avatar)}
                        name={n.actor.name}
                        size="md"
                        className="h-11 w-11"
                      />
                    ) : (
                      <span className="grid h-11 w-11 place-items-center rounded-full bg-canvas text-lg">
                        {notificationIcon[n.type] || '🔔'}
                      </span>
                    )}
                    <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-line bg-white text-[11px]">
                      {notificationIcon[n.type] || '🔔'}
                    </span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-sm leading-snug text-ink', !n.read && 'font-medium')}>
                      {n.text}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-400">
                      <span>{timeAgo(n.createdAt)}</span>
                      {n.type === 'message' && (
                        <span className="rounded-full bg-canvas px-2 py-0.5 font-medium text-ink-500">Message</span>
                      )}
                      {n.type === 'connection_request' && (
                        <Link
                          to="/network"
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium text-brand-700 hover:underline"
                        >
                          Review invitation
                        </Link>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!n.read && <span className="mr-1 h-2 w-2 rounded-full bg-brand-600" title="Unread" />}
                    <IconButton
                      label="Delete notification"
                      className="opacity-0 transition group-hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        remove.mutate(n._id);
                      }}
                    >
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {query.hasNextPage && (
          <div className="border-t border-line p-4 text-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => query.fetchNextPage()}
              loading={query.isFetchingNextPage}
            >
              Load older notifications
            </Button>
          </div>
        )}

        {!query.isLoading && meta?.unreadCount === 0 && items.length > 0 && filter === 'unread' && (
          <EmptyState icon={CheckCheck} title="Nothing unread" description="You have read everything in your inbox." />
        )}
      </Card>
    </PageContainer>
  );
}
