import { Article } from '../models/Community.js';
import { Comment, Reaction } from '../models/Post.js';
import { SavedItem } from '../models/Misc.js';
import { User } from '../models/User.js';
import { ApiError, escapeRegex, paginate, slugify } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const authorSel = 'name avatar headline username';

const readMinutes = (content) => {
  const words = String(content).replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
};

export const listArticles = async (req, res) => {
  const { q, tag, category, author } = req.query;
  const query = { status: 'published' };
  if (q) query.$or = [{ title: new RegExp(escapeRegex(q), 'i') }, { subtitle: new RegExp(escapeRegex(q), 'i') }, { content: new RegExp(escapeRegex(q), 'i') }, { tags: new RegExp(escapeRegex(q), 'i') }];
  if (tag) query.tags = tag;
  if (category && category !== 'All') query.category = category;
  if (author) {
    const user = await User.findOne({ username: author }).select('_id');
    if (!user) return res.json({ success: true, data: [], meta: { total: 0, page: 1, hasMore: false } });
    query.author = user._id;
  }
  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 9);
  const [articles, total] = await Promise.all([
    Article.find(query).sort(req.query.sort === 'popular' ? { views: -1 } : { publishedAt: -1 }).skip(skip).limit(limit).populate('author', authorSel),
    Article.countDocuments(query),
  ]);
  res.json({ success: true, data: articles, meta: { page, total, hasMore: skip + articles.length < total } });
};

export const getArticle = async (req, res) => {
  const article = await Article.findOneAndUpdate({ slug: req.params.slug, status: 'published' }, { $inc: { views: 1 } }, { new: true }).populate('author', authorSel);
  if (!article) throw new ApiError(404, 'Article not found');
  const [myReaction, isSaved, related] = await Promise.all([
    req.user ? Reaction.findOne({ user: req.user._id, targetType: 'article', target: article._id }) : null,
    req.user ? SavedItem.exists({ user: req.user._id, itemType: 'article', item: article._id }) : null,
    Article.find({ status: 'published', _id: { $ne: article._id }, tags: { $in: article.tags } }).sort({ publishedAt: -1 }).limit(3).select('title slug cover readMinutes views tags').populate('author', authorSel),
  ]);
  res.json({ success: true, data: { ...article.toObject(), myReaction: myReaction?.type || null, isSaved: Boolean(isSaved), related } });
};

export const myArticles = async (req, res) => {
  const articles = await Article.find({ author: req.user._id }).sort({ updatedAt: -1 });
  res.json({ success: true, data: articles });
};

export const createArticle = async (req, res) => {
  const { title, subtitle, content, cover, tags = [], category = 'Career', status = 'published' } = req.body;
  if (!title?.trim()) throw new ApiError(422, 'Article title is required');
  if (!content?.trim()) throw new ApiError(422, 'Article content is required');
  if (String(content).replace(/<[^>]+>/g, '').trim().length < 30) throw new ApiError(422, 'Write at least a short paragraph before publishing');
  let slug = slugify(title);
  let i = 0;
  while (await Article.exists({ slug })) {
    i += 1;
    slug = `${slugify(title)}-${i + 1}`;
  }
  const article = await Article.create({
    author: req.user._id,
    title,
    slug,
    subtitle,
    content,
    cover,
    tags: tags.map((t) => String(t).replace(/^#/, '').toLowerCase()),
    category,
    readMinutes: readMinutes(content),
    status,
    publishedAt: status === 'published' ? new Date() : undefined,
  });
  res.status(201).json({ success: true, data: article });
};

export const updateArticle = async (req, res) => {
  const article = await Article.findById(req.params.id);
  if (!article) throw new ApiError(404, 'Article not found');
  if (String(article.author) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only edit your own articles');
  ['title', 'subtitle', 'content', 'cover', 'tags', 'category', 'status'].forEach((k) => {
    if (req.body[k] !== undefined) article[k] = req.body[k];
  });
  if (req.body.content) article.readMinutes = readMinutes(req.body.content);
  if (req.body.status === 'published' && !article.publishedAt) article.publishedAt = new Date();
  await article.save();
  res.json({ success: true, data: article });
};

export const deleteArticle = async (req, res) => {
  const article = await Article.findById(req.params.id);
  if (!article) throw new ApiError(404, 'Article not found');
  if (String(article.author) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'You can only delete your own articles');
  await Promise.all([Comment.deleteMany({ article: article._id }), Reaction.deleteMany({ targetType: 'article', target: article._id }), article.deleteOne()]);
  res.json({ success: true, message: 'Article deleted' });
};

export const reactToArticle = async (req, res) => {
  const article = await Article.findById(req.params.id);
  if (!article) throw new ApiError(404, 'Article not found');
  const existing = await Reaction.findOne({ user: req.user._id, targetType: 'article', target: article._id });
  if (existing) {
    await existing.deleteOne();
    article.likeCount = Math.max(0, article.likeCount - 1);
    await article.save();
    return res.json({ success: true, data: { liked: false, likeCount: article.likeCount } });
  }
  await Reaction.create({ user: req.user._id, targetType: 'article', target: article._id, type: 'like' });
  article.likeCount += 1;
  await article.save();
  await notify({
    recipient: article.author,
    actor: req.user._id,
    type: 'reaction',
    text: `${req.user.name} liked your article "${article.title}"`,
    entityType: 'article',
    entityId: article._id,
    link: `/articles/${article.slug}`,
  });
  res.json({ success: true, data: { liked: true, likeCount: article.likeCount } });
};

export const articleComments = async (req, res) => {
  const article = await Article.findOne({ slug: req.params.slug });
  if (!article) throw new ApiError(404, 'Article not found');
  const comments = await Comment.find({ article: article._id }).populate('author', authorSel).sort({ createdAt: 1 }).limit(200);
  res.json({ success: true, data: comments });
};

export const addArticleComment = async (req, res) => {
  const article = await Article.findOne({ slug: req.params.slug });
  if (!article) throw new ApiError(404, 'Article not found');
  if (!req.body.content?.trim()) throw new ApiError(422, 'Comment cannot be empty');
  const comment = await Comment.create({ article: article._id, author: req.user._id, content: req.body.content });
  article.commentCount += 1;
  await article.save();
  if (String(article.author) !== String(req.user._id)) {
    await notify({
      recipient: article.author,
      actor: req.user._id,
      type: 'comment',
      text: `${req.user.name} commented on your article`,
      entityType: 'article',
      entityId: article._id,
      link: `/articles/${article.slug}`,
    });
  }
  await comment.populate('author', authorSel);
  res.status(201).json({ success: true, data: comment });
};

export const deleteArticleComment = async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment?.article) throw new ApiError(404, 'Comment not found');
  const article = await Article.findById(comment.article);
  if (String(comment.author) !== String(req.user._id) && req.user.role !== 'admin' && String(article?.author) !== String(req.user._id)) throw new ApiError(403, 'You cannot delete this comment');
  await comment.deleteOne();
  if (article) {
    article.commentCount = Math.max(0, article.commentCount - 1);
    await article.save();
  }
  res.json({ success: true, message: 'Comment deleted' });
};

export const saveArticle = async (req, res) => {
  const article = await Article.findOne({ slug: req.params.slug });
  if (!article) throw new ApiError(404, 'Article not found');
  const existing = await SavedItem.findOne({ user: req.user._id, itemType: 'article', item: article._id });
  if (existing) {
    await existing.deleteOne();
    return res.json({ success: true, data: { saved: false } });
  }
  await SavedItem.create({ user: req.user._id, itemType: 'article', item: article._id, itemTypeModel: 'Article' });
  res.json({ success: true, data: { saved: true } });
};
