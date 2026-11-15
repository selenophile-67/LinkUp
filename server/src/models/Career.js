import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    title: String,
    body: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    logo: { type: String, default: '' },
    cover: { type: String, default: '' },
    industry: { type: String, default: '' },
    size: { type: String, default: '11-50 employees' },
    headquarters: { type: String, default: '' },
    website: { type: String, default: '' },
    founded: String,
    description: { type: String, default: '' },
    specialties: [String],
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    followerCount: { type: Number, default: 0 },
    reviews: [reviewSchema],
    verified: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  },
  { timestamps: true }
);
companySchema.index({ name: 'text', industry: 'text', description: 'text' });
companySchema.virtual('rating').get(function () {
  if (!this.reviews?.length) return 0;
  return Math.round((this.reviews.reduce((s, r) => s + r.rating, 0) / this.reviews.length) * 10) / 10;
});
companySchema.set('toJSON', { virtuals: true });
companySchema.set('toObject', { virtuals: true });

export const Company = mongoose.model('Company', companySchema);

const jobQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    required: { type: Boolean, default: false },
    type: { type: String, default: 'text' },
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    responsibilities: [String],
    qualifications: [String],
    skills: [String],
    location: { type: String, default: '' },
    workplace: { type: String, enum: ['On-site', 'Remote', 'Hybrid'], default: 'On-site' },
    employmentType: { type: String, enum: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'], default: 'Full-time' },
    experienceLevel: { type: String, enum: ['Entry level', 'Associate', 'Mid-Senior level', 'Director', 'Executive'], default: 'Mid-Senior level' },
    industry: String,
    salaryMin: Number,
    salaryMax: Number,
    currency: { type: String, default: 'USD' },
    easyApply: { type: Boolean, default: true },
    status: { type: String, enum: ['open', 'closed', 'draft'], default: 'open' },
    deadline: Date,
    applicantCount: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },
    clickCount: { type: Number, default: 0 },
    questions: [jobQuestionSchema],
  },
  { timestamps: true }
);
jobSchema.index({ title: 'text', description: 'text', skills: 'text', location: 'text' });
jobSchema.index({ createdAt: -1 });
jobSchema.index({ status: 1, employmentType: 1, workplace: 1 });

export const Job = mongoose.model('Job', jobSchema);

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
    applicant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    resumeUrl: String,
    resumeName: String,
    coverLetter: { type: String, maxlength: 5000 },
    answers: [{ question: String, answer: String }],
    status: {
      type: String,
      enum: ['Applied', 'Under Review', 'Shortlisted', 'Interview', 'Rejected', 'Offered', 'Withdrawn'],
      default: 'Applied',
    },
    history: [{ status: String, at: { type: Date, default: Date.now }, note: String }],
  },
  { timestamps: true }
);
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true });
applicationSchema.index({ applicant: 1, createdAt: -1 });

export const JobApplication = mongoose.model('JobApplication', applicationSchema);
