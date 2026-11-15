import { Event } from '../models/Community.js';
import { Company } from '../models/Career.js';
import { ApiError, escapeRegex, paginate, slugify } from '../utils/helpers.js';
import { notify } from '../utils/notify.js';

const attendeeSel = 'name avatar headline username';
const decorate = (event, userId) => {
  const obj = event.toObject ? event.toObject() : event;
  const mine = userId ? event.attendees.find((a) => String(a.user._id || a.user) === String(userId)) : null;
  return {
    ...obj,
    goingCount: event.attendees.filter((a) => a.status === 'going').length,
    interestedCount: event.attendees.filter((a) => a.status === 'interested').length,
    myStatus: mine?.status || null,
  };
};

export const listEvents = async (req, res) => {
  const { q, category, upcoming } = req.query;
  const query = {};
  if (q) query.$or = [{ title: new RegExp(escapeRegex(q), 'i') }, { description: new RegExp(escapeRegex(q), 'i') }, { location: new RegExp(escapeRegex(q), 'i') }];
  if (category && category !== 'All') query.category = category;
  if (upcoming !== 'false') query.startsAt = { $gte: new Date(Date.now() - 3 * 3600000) };
  const { skip, limit, page } = paginate(req.query, req.query.page, req.query.limit || 9);
  const [events, total] = await Promise.all([
    Event.find(query).sort({ startsAt: 1 }).skip(skip).limit(limit).populate('organizer', attendeeSel).populate('company', 'name logo slug'),
    Event.countDocuments(query),
  ]);
  res.json({ success: true, data: events.map((e) => decorate(e, req.user?._id)), meta: { page, total, hasMore: skip + events.length < total } });
};

export const getEvent = async (req, res) => {
  const event = await Event.findOne(/^[a-f0-9]{24}$/i.test(req.params.slug) ? { _id: req.params.slug } : { slug: req.params.slug })
    .populate('organizer', attendeeSel)
    .populate('company', 'name logo slug industry followerCount verified')
    .populate('attendees.user', attendeeSel);
  if (!event) throw new ApiError(404, 'Event not found');
  res.json({ success: true, data: decorate(event, req.user?._id) });
};

export const createEvent = async (req, res) => {
  const { title, description, startsAt, category = 'Webinar', cover, endsAt, location, online = true, link, companyId } = req.body;
  if (!title?.trim() || !description?.trim() || !startsAt) throw new ApiError(422, 'Title, description and start date are required');
  let slug = slugify(title);
  let i = 0;
  while (await Event.exists({ slug })) {
    i += 1;
    slug = `${slugify(title)}-${i + 1}`;
  }
  if (companyId) {
    const company = await Company.findById(companyId);
    if (!company) throw new ApiError(404, 'Company not found');
    if (req.user.role !== 'admin' && String(company.admin) !== String(req.user._id)) throw new ApiError(403, 'You can only host events for your company');
  }
  const event = await Event.create({
    title,
    slug,
    description,
    category,
    cover,
    startsAt,
    endsAt,
    location,
    online,
    link,
    company: companyId || undefined,
    organizer: req.user._id,
    attendees: [{ user: req.user._id, status: 'going' }],
  });
  const populated = await Event.findById(event._id).populate('organizer', attendeeSel).populate('company', 'name logo slug');
  res.status(201).json({ success: true, data: decorate(populated, req.user._id) });
};

export const updateEvent = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, 'Event not found');
  if (String(event.organizer) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'Only the organizer can edit this event');
  ['title', 'description', 'category', 'cover', 'startsAt', 'endsAt', 'location', 'online', 'link'].forEach((k) => {
    if (req.body[k] !== undefined) event[k] = req.body[k];
  });
  await event.save();
  const populated = await Event.findById(event._id).populate('organizer', attendeeSel).populate('company', 'name logo slug');
  res.json({ success: true, data: decorate(populated, req.user._id) });
};

export const deleteEvent = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, 'Event not found');
  if (String(event.organizer) !== String(req.user._id) && req.user.role !== 'admin') throw new ApiError(403, 'Only the organizer can delete this event');
  await event.deleteOne();
  res.json({ success: true, message: 'Event deleted' });
};

export const rsvp = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new ApiError(404, 'Event not found');
  const status = req.body.status || 'going';
  if (!['going', 'interested', 'none'].includes(status)) throw new ApiError(400, 'Invalid RSVP status');
  const existing = event.attendees.find((a) => String(a.user) === String(req.user._id));
  if (status === 'none') {
    event.attendees = event.attendees.filter((a) => String(a.user) !== String(req.user._id));
  } else if (existing) {
    existing.status = status;
  } else {
    event.attendees.push({ user: req.user._id, status });
    if (String(event.organizer) !== String(req.user._id)) {
      await notify({
        recipient: event.organizer,
        actor: req.user._id,
        type: 'event',
        text: `${req.user.name} is ${status === 'going' ? 'going to' : 'interested in'} ${event.title}`,
        entityType: 'event',
        entityId: event._id,
        link: `/events/${event.slug}`,
      });
    }
  }
  await event.save();
  const updated = await Event.findById(event._id).populate('attendees.user', attendeeSel);
  res.json({ success: true, data: decorate(updated, req.user._id) });
};

export const attendees = async (req, res) => {
  const event = await Event.findById(req.params.id).populate('attendees.user', attendeeSel);
  if (!event) throw new ApiError(404, 'Event not found');
  res.json({
    success: true,
    data: {
      going: event.attendees.filter((a) => a.status === 'going'),
      interested: event.attendees.filter((a) => a.status === 'interested'),
    },
  });
};
