import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MessageSquare, Search, UserCheck, UserPlus, Users, X, Sparkles, Send, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { PageContainer, PageHeader } from '../components/layout';
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Input, PageTabs } from '../components/ui';
import { toastError, toastSuccess } from '../store/ui';
import { cn, profilePath } from '../lib/utils';

export const PersonCard = ({ person, onConnect, onFollow, connected, following, mutual = 0, compact = false }) => {
  const navigate = useNavigate();
  return (
    <Card className={cn('flex flex-col p-4', compact ? 'gap-2' : 'gap-3')}>
      <div className="flex items-start gap-3">
        <Link to={profilePath(person)}>
          <Avatar user={person} size={compact ? 46 : 56} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to={profilePath(person)} className="block truncate text-sm font-bold text-ink-900 hover:underline">
            {person.name}
          </Link>
          <p className="line-clamp-2 text-xs leading-5 text-ink-500">{person.headline}</p>
          {person.location && <p className="mt-0.5 truncate text-[11px] text-ink-400">{person.location}</p>}
        </div>
      </div>
      {mutual > 0 && <p className="text-[11px] font-medium text-ink-500"><Users size={11} className="mr-1 inline" />{mutual} mutual connection{mutual === 1 ? '' : 's'}</p>}
      {person.sharedSkills?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {person.sharedSkills.slice(0, 3).map((s) => (
            <span key={s} className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-medium text-ink-600">{s}</span>
          ))}
        </div>
      )}
      <div className="mt-auto flex gap-2">
        <Button
          variant={connected ? 'secondary' : 'primary'}
          size="sm"
          className="flex-1"
          disabled={connected}
          onClick={() => onConnect?.(person)}
        >
          {connected ? (<><Check size={14} /> Connected</>) : (<><UserPlus size={14} /> Connect</>)}
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" onClick={() => navigate(`/messaging?compose=${person._id}`)}>
          <MessageSquare size={14} /> Message
        </Button>
      </div>
      {onFollow && (
        <button onClick={() => onFollow(person)} className={cn('text-xs font-semibold hover:underline', following ? 'text-ink-500' : 'text-brand-700')}>
          {following ? 'Following' : 'Follow'}
        </button>
      )}
    </Card>
  );
};

const InvitationRow = ({ conn, direction, onRespond }) => {
  const person = direction === 'received' ? conn.requester : conn.recipient;
  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <Link to={profilePath(person)}>
        <Avatar user={person} size={52} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link to={profilePath(person)} className="block truncate text-sm font-bold text-ink-900 hover:underline">{person?.name}</Link>
        <p className="line-clamp-2 text-xs leading-5 text-ink-500">{person?.headline}</p>
        {direction === 'received' && conn.message && (
          <p className="mt-1.5 rounded-lg bg-ink-50 px-2.5 py-1.5 text-xs italic text-ink-600">“{conn.message}”</p>
        )}
        <p className="mt-1 text-[11px] text-ink-400">{direction === 'received' ? 'Wants to connect' : 'Invitation pending'}</p>
      </div>
      <div className="flex gap-2">
        {direction === 'received' ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => onRespond(conn, 'reject')}>Ignore</Button>
            <Button size="sm" onClick={() => onRespond(conn, 'accept')}><Check size={14} /> Accept</Button>
          </>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => onRespond(conn, 'withdraw')}><X size={14} /> Withdraw</Button>
        )}
      </div>
    </Card>
  );
};

export default function Network() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('connections');
  const [q, setQ] = useState('');
  const [pending, setPending] = useState(new Set());
  const [following, setFollowing] = useState(new Set());

  const overview = useQuery({
    queryKey: ['network', 'overview'],
    queryFn: async () => (await api.get('/connections/overview')).data,
  });
  const connections = useQuery({
    queryKey: ['connections'],
    queryFn: async () => (await api.get('/connections')).data,
    enabled: tab === 'connections',
  });
  const suggestions = useQuery({
    queryKey: ['suggestions', 'page'],
    queryFn: async () => (await api.get('/users/suggestions', { limit: 12 })).data,
    enabled: tab === 'suggestions',
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['network'] });
    qc.invalidateQueries({ queryKey: ['connections'] });
    qc.invalidateQueries({ queryKey: ['suggestions'] });
    qc.invalidateQueries({ queryKey: ['feed'] });
  };

  const respond = async (conn, action) => {
    try {
      await api.post(`/connections/${conn._id}/respond`, { action });
      toastSuccess(action === 'accept' ? 'Connection accepted' : action === 'withdraw' ? 'Invitation withdrawn' : 'Invitation ignored');
      refresh();
    } catch (err) {
      toastError(err.message);
    }
  };

  const connect = async (person) => {
    setPending((s) => new Set(s).add(person._id));
    try {
      await api.post('/connections/request', { userId: person._id });
      toastSuccess(`Invitation sent to ${person.name.split(' ')[0]}`);
      refresh();
    } catch (err) {
      toastError(err.message);
    } finally {
      setPending((s) => {
        const next = new Set(s);
        next.delete(person._id);
        return next;
      });
    }
  };

  const follow = async (person) => {
    try {
      const res = await api.post(`/users/${person._id}/follow`);
      setFollowing((s) => {
        const next = new Set(s);
        if (res.data.following) next.add(person._id);
        else next.delete(person._id);
        return next;
      });
      toastSuccess(res.data.following ? `Following ${person.name.split(' ')[0]}` : 'Unfollowed');
    } catch (err) {
      toastError(err.message);
    }
  };

  const connList = (connections.data || []).filter((p) => !q || p.name?.toLowerCase().includes(q.toLowerCase()) || p.headline?.toLowerCase().includes(q.toLowerCase()));
  const received = overview.data?.received || [];
  const sent = overview.data?.sent || [];
  const counts = overview.data?.counts || {};

  return (
    <PageContainer>
      <PageHeader
        title="My Network"
        subtitle="The people you know, the people who want to know you, and the people you should meet."
        icon={Users}
        actions={
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your network" className="field pl-9" />
          </div>
        }
      />

      <div className="card mb-4 grid grid-cols-3 divide-x divide-line px-2 py-4 text-center">
        {[
          { label: 'Connections', value: counts.connections || 0, tab: 'connections' },
          { label: 'Invitations', value: received.length, tab: 'invitations' },
          { label: 'Following', value: userFollowDisplay(counts), tab: 'suggestions' },
        ].map((s) => (
          <button key={s.label} onClick={() => setTab(s.tab)} className="group px-2">
            <p className="text-xl font-extrabold text-ink-900 group-hover:text-brand-700">{s.value}</p>
            <p className="text-[11px] font-medium text-ink-500">{s.label}</p>
          </button>
        ))}
      </div>

      <div className="mb-3 overflow-x-auto">
        <PageTabs
          tabs={[
            { value: 'connections', label: 'Connections', count: counts.connections },
            { value: 'invitations', label: 'Invitations', count: received.length },
            { value: 'sent', label: 'Sent', count: sent.length },
            { value: 'suggestions', label: 'Suggested for you' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'connections' && (
        <>
          {connections.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...Array(6)].map((_, i) => <Card key={i} className="h-44 animate-pulse bg-white" />)}</div>
          ) : connections.isError ? (
            <ErrorState message={connections.error?.message} onRetry={connections.refetch} />
          ) : connList.length === 0 ? (
            <EmptyState icon={UserCheck} title={q ? 'No matches in your network' : 'No connections yet'} description={q ? 'Try a different search.' : 'Start with people who share your interests or work.'} action={<Button onClick={() => setTab('suggestions')}>Find people</Button>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {connList.map((p) => (
                <PersonCard key={p._id} person={p} connected onConnect={() => {}} onFollow={follow} following={following.has(p._id)} />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'invitations' && (
        <div className="space-y-2.5">
          {received.length === 0 ? (
            <EmptyState icon={UserPlus} title="No pending invitations" description="When someone invites you to connect, it will show up here." />
          ) : (
            received.map((c) => <InvitationRow key={c._id} conn={c} direction="received" onRespond={respond} />)
          )}
        </div>
      )}

      {tab === 'sent' && (
        <div className="space-y-2.5">
          {sent.length === 0 ? (
            <EmptyState icon={Send} title="No pending invitations" description="Invitations you send will appear here until they are answered." />
          ) : (
            sent.map((c) => <InvitationRow key={c._id} conn={c} direction="sent" onRespond={respond} />)
          )}
        </div>
      )}

      {tab === 'suggestions' && (
        <>
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3.5 py-2.5 text-xs text-brand-800">
            <Sparkles size={15} />
            Suggestions are based on mutual connections, shared skills, industry, and profile type.
          </div>
          {suggestions.isLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[...Array(6)].map((_, i) => <Card key={i} className="h-48 animate-pulse bg-white" />)}</div>
          ) : suggestions.isError ? (
            <ErrorState message={suggestions.error?.message} onRetry={suggestions.refetch} />
          ) : !suggestions.data?.length ? (
            <EmptyState icon={Users} title="You are well connected" description="No new suggestions right now. Check back later as your network grows." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {suggestions.data.map((p) => (
                <PersonCard
                  key={p._id}
                  person={p}
                  mutual={p.mutualConnections}
                  onConnect={connect}
                  onFollow={follow}
                  following={following.has(p._id)}
                  compact
                />
              ))}
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}

const userFollowDisplay = (counts) => counts.followers ?? 0;
