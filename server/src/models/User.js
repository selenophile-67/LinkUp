import mongoose from 'mongoose';

const experienceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    employmentType: { type: String, default: 'Full-time' },
    location: String,
    startDate: Date,
    endDate: Date,
    current: { type: Boolean, default: false },
    description: String,
    skills: [String],
  },
  { _id: true, timestamps: true }
);

const educationSchema = new mongoose.Schema(
  {
    institution: { type: String, required: true, trim: true },
    degree: String,
    field: String,
    startDate: Date,
    endDate: Date,
    grade: String,
    activities: String,
    description: String,
  },
  { _id: true, timestamps: true }
);

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    level: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'], default: 'Intermediate' },
    category: { type: String, default: 'Professional' },
    endorsements: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: true }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    organization: String,
    issueDate: Date,
    expirationDate: Date,
    credentialId: String,
    credentialUrl: String,
    fileUrl: String,
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: String,
    technologies: [String],
    url: String,
    repoUrl: String,
    images: [String],
    startDate: Date,
    endDate: Date,
  },
  { _id: true }
);

const achievementSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Award', 'Publication', 'Hackathon', 'Competition', 'Volunteering', 'Course', 'Language'], default: 'Award' },
    title: { type: String, required: true },
    organization: String,
    date: Date,
    description: String,
  },
  { _id: true }
);

const recommendationSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true },
    relationship: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const settingsSchema = new mongoose.Schema(
  {
    profileVisibility: { type: String, enum: ['public', 'connections', 'private'], default: 'public' },
    showConnections: { type: Boolean, default: true },
    showActivity: { type: Boolean, default: true },
    whoCanMessage: { type: String, enum: ['anyone', 'connections'], default: 'anyone' },
    whoCanSeeEmail: { type: String, enum: ['connections', 'nobody'], default: 'connections' },
    whoCanConnect: { type: String, enum: ['anyone', 'connections_of_connections'], default: 'anyone' },
    emailNotifications: { type: Boolean, default: true },
    pushNotifications: { type: Boolean, default: true },
    notificationTypes: {
      connections: { type: Boolean, default: true },
      reactions: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      jobs: { type: Boolean, default: true },
      events: { type: Boolean, default: true },
    },
    blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    username: { type: String, unique: true, index: true, lowercase: true },
    role: { type: String, enum: ['user', 'recruiter', 'company_admin', 'admin'], default: 'user' },
    profileType: {
      type: String,
      enum: ['student', 'professional', 'recruiter', 'freelancer', 'entrepreneur', 'company'],
      default: 'professional',
    },
    avatar: { type: String, default: '' },
    cover: { type: String, default: '' },
    headline: { type: String, default: '', maxlength: 220 },
    about: { type: String, default: '', maxlength: 2600 },
    location: { type: String, default: '' },
    country: { type: String, default: '' },
    industry: { type: String, default: '' },
    website: { type: String, default: '' },
    phone: { type: String, default: '' },
    openTo: [{ type: String }],
    interests: [{ type: String }],
    experience: [experienceSchema],
    education: [educationSchema],
    skills: [skillSchema],
    certifications: [certificationSchema],
    projects: [projectSchema],
    achievements: [achievementSchema],
    recommendations: [recommendationSchema],
    savedPostsCount: { type: Number, default: 0 },
    settings: { type: settingsSchema, default: () => ({}) },
    premium: {
      plan: { type: String, default: 'free' },
      since: Date,
    },
    stats: {
      connectionCount: { type: Number, default: 0 },
      followerCount: { type: Number, default: 0 },
      followingCount: { type: Number, default: 0 },
      profileViews: { type: Number, default: 0 },
      postImpressions: { type: Number, default: 0 },
      searchAppearances: { type: Number, default: 0 },
    },
    emailVerified: { type: Boolean, default: false },
    verificationToken: { type: String, select: false },
    resetToken: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    onboardingStep: { type: Number, default: 1 },
    onboardingComplete: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
    provider: { type: String, enum: ['local', 'google'], default: 'local' },
    resume: { url: String, updatedAt: Date, name: String },
    lastActiveAt: { type: Date, default: Date.now },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company' },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', headline: 'text', skills: 'text', about: 'text' });
userSchema.index({ 'stats.connectionCount': -1 });

userSchema.virtual('profileCompletion').get(function () {
  const checks = [
    Boolean(this.avatar),
    Boolean(this.headline),
    Boolean(this.about),
    this.experience?.length > 0,
    this.education?.length > 0,
    this.skills?.length > 0,
    Boolean(this.location),
    Boolean(this.cover),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
});

userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });

export const User = mongoose.model('User', userSchema);
