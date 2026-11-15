import mongoose from 'mongoose';

const collectionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);
collectionSchema.index({ user: 1, name: 1 }, { unique: true });
export const Collection = mongoose.model('Collection', collectionSchema);

const savedItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    itemType: { type: String, enum: ['post', 'article', 'job', 'event', 'course'], required: true },
    item: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'itemTypeModel' },
    itemTypeModel: { type: String, default: 'Post' },
    collection: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection' },
  },
  { timestamps: true }
);
savedItemSchema.index({ user: 1, itemType: 1, item: 1 }, { unique: true });

export const SavedItem = mongoose.model('SavedItem', savedItemSchema);

const reportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['post', 'comment', 'article', 'user', 'company', 'job'], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true },
    details: String,
    status: { type: String, enum: ['pending', 'reviewed', 'dismissed', 'actioned'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolutionNote: String,
  },
  { timestamps: true }
);
reportSchema.index({ status: 1, createdAt: -1 });

export const Report = mongoose.model('Report', reportSchema);

const subscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    plan: { type: String, enum: ['free', 'premium'], default: 'free' },
    status: { type: String, enum: ['active', 'canceled', 'past_due'], default: 'active' },
    provider: { type: String, default: 'sandbox' },
    amount: { type: Number, default: 0 },
    currency: { type: String, default: 'USD' },
    startedAt: { type: Date, default: Date.now },
    renewsAt: Date,
    canceledAt: Date,
    history: [{ plan: String, amount: Number, status: String, at: { type: Date, default: Date.now }, note: String }],
  },
  { timestamps: true }
);
subscriptionSchema.index({ user: 1 });

export const Subscription = mongoose.model('Subscription', subscriptionSchema);

const adminLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    targetType: String,
    targetId: mongoose.Schema.Types.ObjectId,
    meta: Object,
  },
  { timestamps: true }
);
export const AdminLog = mongoose.model('AdminLog', adminLogSchema);
