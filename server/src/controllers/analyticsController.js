import { Post, Comment, Reaction, ProfileView } from '../models/Post.js';
import { Connection, Follow } from '../models/Social.js';
import { User } from '../models/User.js';
import { Job, JobApplication } from '../models/Career.js';
import { ApiError, reactionTotal } from '../utils/helpers.js';

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

const fillSeries = (rows, days) => {
  const map = new Map(rows.map((r) => [r._id, r.count]));
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const key = dayKey(d);
    out.push({ date: key, count: map.get(key) || 0 });
  }
  return out;
};

export const myAnalytics = async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const since = new Date(Date.now() - days * 86400000);
  const prevSince = new Date(Date.now() - days * 2 * 86400000);
  const me = req.user._id;

  const [myPosts, profileViews, prevViews, newFollowers, newConnections, followersTotal, connectionsTotal, searchAppearances] = await Promise.all([
    Post.find({ author: me, isDraft: false }).select('content counts commentCount shareCount impressions createdAt').sort({ createdAt: -1 }).limit(100),
    ProfileView.find({ profile: me, createdAt: { $gte: since } }).select('createdAt'),
    ProfileView.countDocuments({ profile: me, createdAt: { $gte: prevSince, $lt: since } }),
    Follow.find({ following: me, createdAt: { $gte: since } }).select('createdAt'),
    Connection.find({ status: 'accepted', respondedAt: { $gte: since }, $or: [{ requester: me }, { recipient: me }] }).select('respondedAt'),
    Follow.countDocuments({ following: me }),
    Connection.countDocuments({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] }),
    User.findById(me).select('stats'),
  ]);

  const postIds = myPosts.map((p) => p._id);
  const [reactionSeries, commentSeries, reactionBreakdown, audience] = await Promise.all([
    Reaction.aggregate([{ $match: { targetType: 'post', target: { $in: postIds }, createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }]),
    Comment.aggregate([{ $match: { post: { $in: postIds }, createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }]),
    Reaction.aggregate([{ $match: { targetType: 'post', target: { $in: postIds } } }, { $group: { _id: '$type', count: { $sum: 1 } } }]),
    audienceBreakdown(me),
  ]);

  const impressions = myPosts.reduce((s, p) => s + (p.impressions || 0), 0);
  const engagement = myPosts.reduce((s, p) => s + reactionTotal(p.counts) + p.commentCount + p.shareCount, 0);
  const topPosts = [...myPosts]
    .map((p) => ({ ...p.toObject(), engagement: reactionTotal(p.counts) + p.commentCount + p.shareCount }))
    .sort((a, b) => b.engagement - a.engagement)
    .slice(0, 5);

  const viewsSeries = fillSeries(
    profileViews.reduce((acc, v) => {
      const key = dayKey(v.createdAt);
      const row = acc.find((r) => r._id === key);
      if (row) row.count += 1;
      else acc.push({ _id: key, count: 1 });
      return acc;
    }, []),
    days
  );
  const engagementSeries = fillSeries(
    [...reactionSeries, ...commentSeries].reduce((acc, r) => {
      const row = acc.find((x) => x._id === r._id);
      if (row) row.count += r.count;
      else acc.push({ _id: r._id, count: r.count });
      return acc;
    }, []),
    days
  );
  const followerSeries = fillSeries(
    newFollowers.reduce((acc, f) => {
      const key = dayKey(f.createdAt);
      const row = acc.find((r) => r._id === key);
      if (row) row.count += 1;
      else acc.push({ _id: key, count: 1 });
      return acc;
    }, []),
    days
  );
  const connectionSeries = fillSeries(
    newConnections.reduce((acc, c) => {
      const key = dayKey(c.respondedAt);
      const row = acc.find((r) => r._id === key);
      if (row) row.count += 1;
      else acc.push({ _id: key, count: 1 });
      return acc;
    }, []),
    days
  );

  res.json({
    success: true,
    data: {
      period: days,
      totals: {
        profileViews: req.user.stats.profileViews,
        searchAppearances: req.user.stats.searchAppearances || 0,
        postImpressions: myPosts.reduce((s, p) => s + (p.impressions || 0), 0),
        engagement,
        followers: followersTotal,
        connections: connectionsTotal,
        viewsInPeriod: profileViews.length,
      },
      deltas: {
        profileViews: prevViews ? Math.round(((profileViews.length - prevViews) / prevViews) * 100) : profileViews.length ? 100 : 0,
        profileViewsPrev: prevViews,
        newFollowers: newFollowers.length,
        newConnections: newConnections.length,
      },
      series: { profileViews: viewsSeries, engagement: engagementSeries, followers: followerSeries, connections: connectionSeries },
      reactionBreakdown: Object.fromEntries(reactionBreakdown.map((r) => [r._id, r.count])),
      topPosts,
      audience,
    },
  });
};

const audienceBreakdown = async (me) => {
  const connections = await Connection.find({ status: 'accepted', $or: [{ requester: me }, { recipient: me }] }).select('requester recipient');
  const userDocs = await User.find({ _id: { $in: connections.map((c) => (String(c.requester) === String(me) ? c.recipient : c.requester)) } }).select('location industry profileType');
  const count = (key) =>
    Object.entries(
      userDocs.reduce((acc, u) => {
        const v = u[key] || 'Unknown';
        acc[v] = (acc[v] || 0) + 1;
        return acc;
      }, {})
    )
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  return { locations: count('location'), industries: count('industry'), seniority: count('profileType') };
};

export const postAnalytics = async (req, res) => {
  const post = await Post.findById(req.params.id).populate('author', 'name username');
  if (!post) throw new ApiError(404, 'Post not found');
  if (String(post.author?._id) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only view analytics for your own posts');
  const reactions = await Reaction.aggregate([{ $match: { targetType: 'post', target: post._id } }, { $group: { _id: '$type', count: { $sum: 1 } } }]);
  const comments = await Comment.find({ post: post._id }).select('createdAt').sort({ createdAt: -1 }).limit(500);
  const uniqueViewers = post.viewers.length;
  const engagement = reactionTotal(post.counts) + post.commentCount + post.shareCount;
  res.json({
    success: true,
    data: {
      post: {
        id: post._id,
        content: post.content.slice(0, 160),
        createdAt: post.createdAt,
        impressions: post.impressions,
        uniqueViewers,
        reactions: reactions.reduce((a, r) => a + r.count, 0),
        comments: post.commentCount,
        shares: post.shareCount,
        engagementRate: post.impressions ? Math.round((engagement / post.impressions) * 1000) / 10 : 0,
      },
      reactionBreakdown: Object.fromEntries(reactions.map((r) => [r._id, r.count])),
      commentTimeline: fillSeries(
        comments.reduce((acc, c) => {
          const key = dayKey(c.createdAt);
          const row = acc.find((r) => r._id === key);
          if (row) row.count += 1;
          else acc.push({ _id: key, count: 1 });
          return acc;
        }, []),
        14
      ),
    },
  });
};

export const recruiterAnalytics = async (req, res) => {
  const jobs = await Job.find({ recruiter: req.user._id }).select('_id title viewCount clickCount applicantCount createdAt');
  const ids = jobs.map((j) => j._id);
  const apps = await JobApplication.find({ job: { $in: ids } }).select('status createdAt');
  res.json({
    success: true,
    data: {
      jobs,
      totals: {
        jobs: jobs.length,
        views: jobs.reduce((s, j) => s + j.viewCount, 0),
        clicks: jobs.reduce((s, j) => s + j.clickCount, 0),
        applications: apps.length,
      },
      statusBreakdown: apps.reduce((acc, a) => {
        acc[a.status] = (acc[a.status] || 0) + 1;
        return acc;
      }, {}),
    },
  });
};

export const adminAnalytics = async (req, res) => {
  const since = new Date(Date.now() - 30 * 86400000);
  const users = await User.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }]);
  const posts = await Post.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }]);
  res.json({ success: true, data: { users: fillSeries(users, 30), posts: fillSeries(posts, 30) } });
};
