import mongoose from 'mongoose';

const authorRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true };

const reactionCountsSchema = new mongoose.Schema(
  {
    like: { type: Number, default: 0 },
    celebrate: { type: Number, default: 0 },
    support: { type: Number, default: 0 },
    love: { type: Number, default: 0 },
    insightful: { type: Number, default: 0 },
    funny: { type: Number, default: 0 },
  },
  { _id: false }
);

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, default: 'image' },
    name: String,
    thumbnail: String,
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    author: authorRef,
    content: { type: String, default: '', maxlength: 5000 },
    type: { type: String, enum: ['text', 'image', 'video', 'document', 'poll', 'article', 'achievement', 'job', 'event'], default: 'text' },
    media: [mediaSchema],
    visibility: { type: String, enum: ['public', 'connections'], default: 'public' },
    hashtags: [String],
    mentions: [authorRef],
    poll: {
      question: String,
      options: [{ text: String, votes: [authorRef] }],
      endsAt: Date,
    },
    repostOf: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    counts: { type: reactionCountsSchema, default: () => ({}) },
    commentCount: { type: Number, default: 0 },
    shareCount: { type: Number, default: 0 },
    impressions: { type: Number, default: 0 },
    viewers: [authorRef],
    pinned: { type: Boolean, default: false },
    editedAt: Date,
    isDraft: { type: Boolean, default: false },
  },
  { timestamps: true }
);

postSchema.index({ createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ hashtags: 1, createdAt: -1 });
postSchema.index({ content: 'text' });

export const Post = mongoose.model('Post', postSchema);

const commentSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: 'Post' },
    article: { type: mongoose.Schema.Types.ObjectId, ref: 'Article' },
    author: authorRef,
    content: { type: String, required: true, maxlength: 2000 },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Comment' },
    likeCount: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
commentSchema.index({ post: 1, createdAt: 1 });
commentSchema.index({ article: 1, createdAt: 1 });

export const Comment = mongoose.model('Comment', commentSchema);

const reactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment', 'article'], required: true },
    target: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'targetType' },
    type: { type: String, enum: ['like', 'celebrate', 'support', 'love', 'insightful', 'funny'], default: 'like' },
  },
  { timestamps: true }
);
reactionSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true });
reactionSchema.index({ target: 1 });

export const Reaction = mongoose.model('Reaction', reactionSchema);

const profileViewSchema = new mongoose.Schema(
  {
    profile: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    viewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, default: 'direct' },
  },
  { timestamps: true }
);
profileViewSchema.index({ profile: 1, createdAt: -1 });
export const ProfileView = mongoose.model('ProfileView', profileViewSchema);
