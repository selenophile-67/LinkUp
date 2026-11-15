import { SavedItem, Collection } from '../models/Misc.js';
import { Post } from '../models/Post.js';
import { Article } from '../models/Community.js';
import { Job } from '../models/Career.js';
import { Event } from '../models/Community.js';
import { ApiError } from '../utils/helpers.js';

const modelFor = { post: Post, article: Article, job: Job, event: Event };
const populateFor = {
  post: [{ path: 'author', select: 'name avatar headline username' }, { path: 'company', select: 'name logo slug' }],
  article: [{ path: 'author', select: 'name avatar headline username' }],
  job: [{ path: 'company', select: 'name logo slug industry' }],
  event: [{ path: 'organizer', select: 'name avatar username' }, { path: 'company', select: 'name logo slug' }],
};

export const listSaved = async (req, res) => {
  const { type } = req.query;
  const query = { user: req.user._id };
  if (type && type !== 'all') query.itemType = type;
  if (req.query.collection) query.collection = req.query.collection;
  const items = await SavedItem.find(query).sort({ createdAt: -1 });

  const grouped = { post: [], article: [], job: [], event: [] };
  for (const s of items) {
    const Model = modelFor[s.itemType];
    if (!Model) continue;
    const doc = await Model.findById(s.item).populate(populateFor[s.itemType]);
    if (doc) grouped[s.itemType].push({ savedId: String(s._id), collection: s.collection, savedAt: s.createdAt, item: doc });
  }
  const collections = await Collection.find({ user: req.user._id }).sort({ createdAt: 1 });
  const counts = {
    all: items.length,
    post: grouped.post.length,
    article: grouped.article.length,
    job: grouped.job.length,
    event: grouped.event.length,
  };
  res.json({ success: true, data: { items, grouped, collections, counts } });
};

export const saveItem = async (req, res) => {
  const { itemType, itemId, collectionId } = req.body;
  const Model = modelFor[itemType];
  if (!Model) throw new ApiError(400, 'Unsupported item type');
  const item = await Model.findById(itemId);
  if (!item) throw new ApiError(404, 'Item not found');
  const existing = await SavedItem.findOne({ user: req.user._id, itemType, item: itemId });
  if (existing) {
    await existing.deleteOne();
    return res.json({ success: true, data: { saved: false } });
  }
  if (collectionId) {
    const collection = await Collection.findOne({ _id: collectionId, user: req.user._id });
    if (!collection) throw new ApiError(404, 'Collection not found');
  }
  const saved = await SavedItem.create({ user: req.user._id, itemType, item: itemId, itemTypeModel: Model.modelName, collection: collectionId || undefined });
  res.status(201).json({ success: true, data: { saved: true, id: saved._id } });
};

export const removeSaved = async (req, res) => {
  const result = await SavedItem.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!result.deletedCount) throw new ApiError(404, 'Saved item not found');
  res.json({ success: true, message: 'Removed from saved items' });
};

export const moveSaved = async (req, res) => {
  const saved = await SavedItem.findOne({ _id: req.params.id, user: req.user._id });
  if (!saved) throw new ApiError(404, 'Saved item not found');
  if (req.body.collectionId) {
    const collection = await Collection.findOne({ _id: req.body.collectionId, user: req.user._id });
    if (!collection) throw new ApiError(404, 'Collection not found');
  }
  saved.collection = req.body.collectionId || undefined;
  await saved.save();
  res.json({ success: true, data: saved });
};

export const listCollections = async (req, res) => {
  const collections = await Collection.find({ user: req.user._id }).sort({ createdAt: 1 });
  const counts = await SavedItem.aggregate([
    { $match: { user: req.user._id } },
    { $group: { _id: '$collection', count: { $sum: 1 } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({ success: true, data: collections.map((c) => ({ ...c.toObject(), count: map.get(String(c._id)) || 0 })) });
};

export const createCollection = async (req, res) => {
  const name = req.body.name?.trim();
  if (!name) throw new ApiError(422, 'Collection name is required');
  const collection = await Collection.create({ user: req.user._id, name });
  res.status(201).json({ success: true, data: collection });
};

export const updateCollection = async (req, res) => {
  const collection = await Collection.findOne({ _id: req.params.id, user: req.user._id });
  if (!collection) throw new ApiError(404, 'Collection not found');
  if (req.body.name?.trim()) collection.name = req.body.name.trim();
  await collection.save();
  res.json({ success: true, data: collection });
};

export const deleteCollection = async (req, res) => {
  const collection = await Collection.findOne({ _id: req.params.id, user: req.user._id });
  if (!collection) throw new ApiError(404, 'Collection not found');
  await SavedItem.updateMany({ user: req.user._id, collection: collection._id }, { $unset: { collection: 1 } });
  await collection.deleteOne();
  res.json({ success: true, message: 'Collection deleted. Items were kept in Saved.' });
};
