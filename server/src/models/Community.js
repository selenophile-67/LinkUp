import mongoose from 'mongoose';

const groupMemberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'admin', 'moderator', 'member'], default: 'member' },
    status: { type: String, enum: ['active', 'pending'], default: 'active' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true },
    cover: { type: String, default: '' },
    privacy: { type: String, enum: ['public', 'private'], default: 'public' },
    rules: [String],
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: [groupMemberSchema],
    pinnedPosts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],
    category: { type: String, default: 'Professional' },
  },
  { timestamps: true }
);
groupSchema.index({ name: 'text', description: 'text' });
groupSchema.index({ 'members.user': 1 });

export const Group = mongoose.model('Group', groupSchema);

const eventAttendeeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['going', 'interested'], default: 'going' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true },
    cover: { type: String, default: '' },
    category: {
      type: String,
      enum: ['Webinar', 'Workshop', 'Hackathon', 'Conference', 'Career Fair', 'Networking', 'Meetup'],
      default: 'Webinar',
    },
    startsAt: { type: Date, required: true },
    endsAt: Date,
    location: String,
    online: { type: Boolean, default: true },
    link: String,
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
    attendees: [eventAttendeeSchema],
  },
  { timestamps: true }
);
eventSchema.index({ startsAt: 1 });
eventSchema.index({ title: 'text', description: 'text' });

export const Event = mongoose.model('Event', eventSchema);

const articleSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    subtitle: String,
    cover: String,
    content: { type: String, required: true },
    tags: [String],
    category: { type: String, default: 'Career' },
    readMinutes: { type: Number, default: 3 },
    views: { type: Number, default: 0 },
    likeCount: { type: Number, default: 0 },
    commentCount: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'published'], default: 'published' },
    publishedAt: Date,
  },
  { timestamps: true }
);
articleSchema.index({ title: 'text', content: 'text', tags: 'text' });

export const Article = mongoose.model('Article', articleSchema);
