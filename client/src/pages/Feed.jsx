import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, Flame, Sparkles, Users, Clock, Rss } from 'lucide-react';
import { api } from '../lib/api';
import { HomeLayout, PageContainer } from '../components/layout';
import { Composer, FeedPostSkeleton, PostCard } from '../components/Social';
import { Button, Card, EmptyState, ErrorState, PageTabs } from '../components/ui';

const filters = [
  { value: 'for-you', label: 'For you', icon: Sparkles },
  { value: 'recent', label: 'Recent', icon: Clock },
  { value: 'following', label: 'Following', icon: Users },
  { value: 'saved', label: 'Saved', icon: Bookmark },
];

export const Feed = () => {
  const [filter, setFilter] = useState('for-you');
  const query = useInfiniteQuery({
    queryKey: ['feed', filter],
    queryFn: async ({ pageParam = 1 }) => {
      const res = await api.get('/posts', { filter, page: pageParam, limit: 8 });
      return res;
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.page || 1) + 1 : undefined),
  });
  const posts = query.data?.pages.flatMap((p) => p.data) || [];

  return (
    <HomeLayout>
      <div className="space-y-3">
        <Composer />
        <div className="card flex items-center justify-between gap-2 px-2 py-1.5">
          <PageTabs
            tabs={filters.map((f) => ({ value: f.value, label: f.label }))}
            value={filter}
            onChange={setFilter}
            className="border-b-0"
          />
          <Link to="/saved" className="hidden pr-2 text-xs font-semibold text-brand-700 hover:underline sm:block">
            Saved items
          </Link>
        </div>

        {query.isLoading ? (
          <div className="space-y-3">
            <FeedPostSkeleton />
            <FeedPostSkeleton />
          </div>
        ) : query.isError ? (
          <ErrorState message={query.error?.message} onRetry={query.refetch} />
        ) : posts.length === 0 ? (
          <EmptyState
            icon={filter === 'saved' ? Bookmark : Rss}
            title={filter === 'saved' ? 'No saved posts yet' : 'Your feed is quiet'}
            description={filter === 'saved' ? 'Save posts to revisit them later.' : 'Follow more people and join groups to bring more ideas into your feed.'}
            action={
              <Button variant="secondary" onClick={() => (filter === 'saved' ? (window.location.href = '/saved') : setFilter('recent'))}>
                {filter === 'saved' ? 'Open saved items' : 'See recent posts'}
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <PostCard key={post._id} post={post} />
            ))}
            {query.hasNextPage && (
              <div className="flex justify-center py-2">
                <Button variant="secondary" size="sm" loading={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                  Load more posts
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </HomeLayout>
  );
};

export const PostDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['post', id],
    queryFn: async () => (await api.get(`/posts/${id}`)).data,
  });
  return (
    <HomeLayout>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="gap-1.5">
            <ArrowLeft size={15} /> Back
          </Button>
          <span className="text-xs font-medium text-ink-400">Post</span>
        </div>
        {isLoading ? (
          <FeedPostSkeleton />
        ) : isError ? (
          <ErrorState message={error?.message || 'Post not found'} onRetry={refetch} />
        ) : (
          <PostCard post={data} detail />
        )}
        <Card className="p-4">
          <p className="text-xs leading-relaxed text-ink-500">
            LINKUP is a demo environment. Reactions, comments, and views are stored in the seeded local database.
          </p>
        </Card>
      </div>
    </HomeLayout>
  );
};
