import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { Post, Comment, Reaction, ProfileView } from './models/Post.js';
import { Connection, Follow } from './models/Social.js';
import { Conversation, Message } from './models/Messaging.js';
import { Notification } from './models/Notification.js';
import { Company, Job, JobApplication } from './models/Career.js';
import { Group, Event, Article } from './models/Community.js';
import { SavedItem, Collection, Report, Subscription, AdminLog } from './models/Misc.js';
import { refreshCounts } from './controllers/userController.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploads = path.resolve(__dirname, '../uploads');
const daysAgo = (n, hours = 0) => new Date(Date.now() - n * 86400000 - hours * 3600000);
const daysAhead = (n, hours = 0) => new Date(Date.now() + n * 86400000 + hours * 3600000);
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const backdate = async (Model, id, date) => {
  await Model.collection.updateOne({ _id: id }, { $set: { createdAt: date, updatedAt: date } });
};

const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true });

const writeAbstract = (file, palette, label, kind = 'cover') => {
  const [c1, c2, c3] = palette;
  const w = kind === 'logo' ? 480 : 1600;
  const h = kind === 'logo' ? 480 : 640;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="0.55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>
    <radialGradient id="r" cx="0.2" cy="0.1" r="0.9"><stop offset="0" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <circle cx="${w * 0.78}" cy="${h * 0.2}" r="${h * 0.42}" fill="#ffffff" opacity="0.10"/>
  <circle cx="${w * 0.62}" cy="${h * 0.85}" r="${h * 0.5}" fill="#ffffff" opacity="0.08"/>
  <path d="M0 ${h * 0.78} C ${w * 0.25} ${h * 0.55}, ${w * 0.45} ${h * 1.05}, ${w} ${h * 0.62} L ${w} ${h} L 0 ${h} Z" fill="#0b1220" opacity="0.22"/>
  <rect width="${w}" height="${h}" fill="url(#r)"/>
  ${kind === 'logo' ? `<text x="50%" y="54%" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="${h * 0.36}" font-weight="800" fill="#ffffff">${esc(label)}</text>` : `<text x="64" y="${h - 72}" font-family="Inter, Segoe UI, sans-serif" font-size="${kind === 'avatar' ? 40 : 44}" font-weight="700" fill="#ffffff" opacity="0.95">${esc(label)}</text><text x="64" y="${h - 34}" font-family="Inter, Segoe UI, sans-serif" font-size="22" fill="#ffffff" opacity="0.7">LINKUP · connect. collaborate. grow.</text>`}
</svg>`;
  fs.writeFileSync(file, svg);
};

const writeSimplePdf = (file, title, subtitle, lines = []) => {
  const escapePdf = (s) => String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  let stream = 'BT\n';
  let y = 748;
  const draw = (text, size, bold = false) => {
    stream += `/${bold ? 'F2' : 'F1'} ${size} Tf\n1 0 0 1 64 ${y} Tm\n(${escapePdf(text)}) Tj\n`;
    y -= size + 9;
  };
  draw(title, 22, true);
  draw(subtitle, 12);
  y -= 10;
  for (const line of lines) draw(line, 11);
  stream += 'ET\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}endstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  fs.writeFileSync(file, Buffer.from(pdf, 'latin1'));
};

const palettes = [
  ['#0b3d91', '#1a6dff', '#58c4ff'],
  ['#2b1b6b', '#6d3bff', '#f05bd0'],
  ['#093f3a', '#0f9b8e', '#7ef0d0'],
  ['#5b1d3b', '#d6427e', '#ffb37a'],
  ['#1b2a4a', '#3a6ea5', '#a9c7ff'],
  ['#3a2a0a', '#b8860b', '#ffe08a'],
  ['#101a2b', '#2c5364', '#7fc8f8'],
  ['#2a0e0e', '#b23a48', '#ffc2a1'],
];

const makeAssets = async (users) => {
  ensureDir(path.join(uploads, 'avatars'));
  ensureDir(path.join(uploads, 'covers'));
  ensureDir(path.join(uploads, 'posts'));
  ensureDir(path.join(uploads, 'documents'));
  ensureDir(path.join(uploads, 'resumes'));

  await Promise.all(
    users.map(async (u, i) => {
      const file = `seed-${u.username}.svg`;
      const target = path.join(uploads, 'avatars', file);
      try {
        const res = await fetch(`https://api.dicebear.com/9.x/notionists-neutral/svg?seed=${encodeURIComponent(u.name)}&backgroundColor=${pick(['e8effc', 'f5efe6', 'e9f7f1', 'fdeef0', 'f0eefe'])}`);
        if (res.ok) fs.writeFileSync(target, await res.text());
      } catch {
        writeAbstract(target, palettes[i % palettes.length], u.name.split(' ').map((x) => x[0]).join(''), 'avatar');
      }
      u.avatar = `/uploads/avatars/${file}`;
    })
  );

  ensureDir(path.join(uploads, 'covers'));
  users.forEach((u, i) => {
    const file = `seed-cover-${u.username}.svg`;
    writeAbstract(path.join(uploads, 'covers', file), palettes[(i + 2) % palettes.length], u.headline || u.name);
    u.cover = `/uploads/covers/${file}`;
  });

  const postImages = [
    ['seed-flux.svg', ['#0b1220', '#1a6dff', '#58c4ff'], 'FLUX — Design System 2.0'],
    ['seed-research.svg', ['#2b1b6b', '#6d3bff', '#f05bd0'], 'Research synthesis workshop'],
    ['seed-accessibility.svg', ['#093f3a', '#0f9b8e', '#7ef0d0'], 'Accessibility audit — key findings'],
    ['seed-metrics.svg', ['#1b2a4a', '#3a6ea5', '#a9c7ff'], 'The metrics dashboard that actually helps'],
    ['seed-offsite.svg', ['#3a2a0a', '#b8860b', '#ffe08a'], 'Team offsite 2026'],
    ['seed-launch.svg', ['#5b1d3b', '#d6427e', '#ffb37a'], 'Product launch week'],
  ];
  postImages.forEach(([file, palette, label]) => {
    writeAbstract(path.join(uploads, 'posts', file), palette, label, 'post');
  });
  return postImages.map(([file]) => `/uploads/posts/${file}`);
};

const uniq = (arr) => [...new Set(arr.filter(Boolean))];

const seed = async () => {
  await connectDB();
  console.log('[seed] clearing database');
  await mongoose.connection.dropDatabase();

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const people = [
    {
      name: 'Alex Morgan', username: 'alexmorgan', email: 'alex.morgan@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Senior Product Designer · Design Systems at Quantum Forge',
      about: 'Product designer focused on turning messy, fast-moving product surfaces into systems people can actually use. Ten years across agencies and product teams, with a soft spot for accessibility and design operations.\n\nCurrently building Flux, a multi-brand design system used by 40+ engineers and designers. I care about the unglamorous work: naming, documentation, and the third iteration.',
      location: 'Berlin, Germany', country: 'Germany', industry: 'Design', openTo: ['Full-time roles', 'Mentoring', 'Speaking'],
      interests: ['design', 'accessibility', 'leadership', 'productdesign', 'careergrowth'],
    },
    {
      name: 'Priya Sharma', username: 'priyasharma', email: 'priya.sharma@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Senior Frontend Engineer · React, TypeScript, Accessibility',
      about: 'I build interfaces that stay fast under pressure. Six years shipping design systems and data-heavy products. Accessibility is not a checklist for me — it is how products earn trust.',
      location: 'Bengaluru, India', country: 'India', industry: 'Software Development', openTo: ['Full-time roles', 'Freelance projects'],
      interests: ['frontend', 'react', 'accessibility', 'performancetuning', 'remotework'],
    },
    {
      name: 'Marcus Chen', username: 'marcuschen', email: 'marcus.chen@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Product Manager · Health platforms at Vertex Health',
      about: 'Product manager working on clinical collaboration tools. Former consultant, recovered spreadsheet maximalist. I write about roadmap honesty and making decisions with incomplete information.',
      location: 'Toronto, Canada', country: 'Canada', industry: 'Health Technology', openTo: ['Mentoring', 'Advisory'],
      interests: ['productmanagement', 'healthtech', 'leadership', 'productdesign'],
    },
    {
      name: 'Sofia Reyes', username: 'sofiareyes', email: 'sofia.reyes@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Data Analyst · Experimentation at Atlas Fintech',
      about: 'I help teams ask better questions before they build dashboards. SQL, Python, and a healthy suspicion of averages.',
      location: 'Madrid, Spain', country: 'Spain', industry: 'Financial Services', openTo: ['Full-time roles'],
      interests: ['data', 'analytics', 'experimentation', 'careergrowth'],
    },
    {
      name: 'Daniel Okafor', username: 'danielokafor', email: 'daniel.okafor@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Backend Engineer · Distributed systems at Northwind Labs',
      about: 'Node.js and Go services at scale. I enjoy boring architecture, clear interfaces, and incident write-ups that people actually read. Remote-first since 2020.',
      location: 'Lagos, Nigeria', country: 'Nigeria', industry: 'Software Development', openTo: ['Full-time roles', 'Mentoring'],
      interests: ['backend', 'nodejs', 'systemdesign', 'remotework', 'engineering'],
    },
    {
      name: 'Harper Lee', username: 'harperlee', email: 'harper.lee@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'UX Researcher at Lumen Studio',
      about: 'Mixed-methods researcher helping teams hear customers over their own opinions. Workshops, interviews, and the occasional well-timed silence in a usability test.',
      location: 'Amsterdam, Netherlands', country: 'Netherlands', industry: 'Design', openTo: ['Full-time roles', 'Speaking'],
      interests: ['uxresearch', 'productdesign', 'design', 'leadership'],
    },
    {
      name: 'Yuki Tanaka', username: 'yukitanaka', email: 'yuki.tanaka@linkup.dev', role: 'user', profileType: 'student',
      headline: 'Computer Science student at The University of Tokyo · ML enthusiast',
      about: 'Third-year CS student exploring machine learning and human-computer interaction. Built a campus accessibility map as a side project, now looking for a summer internship.',
      location: 'Tokyo, Japan', country: 'Japan', industry: 'Higher Education', openTo: ['Internships', 'Mentoring'],
      interests: ['machinelearning', 'frontend', 'accessibility', 'careergrowth'],
    },
    {
      name: 'Omar Haddad', username: 'omarhaddad', email: 'omar.haddad@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Junior Developer at GreenGrid Energy',
      about: 'Fresh graduate building internal tools for renewable energy teams. Learning in public and documenting the messy parts. My first production bug was a date format. I survived.',
      location: 'Amman, Jordan', country: 'Jordan', industry: 'Renewable Energy', openTo: ['Mentoring', 'Full-time roles'],
      interests: ['javascript', 'react', 'careergrowth', 'sustainability'],
    },
    {
      name: 'Ravi Patel', username: 'ravipatel', email: 'ravi.patel@linkup.dev', role: 'user', profileType: 'freelancer',
      headline: 'Freelance Full-Stack Developer · React & Node.js',
      about: 'Independent developer shipping web apps for early-stage teams. I handle the whole path from Figma to production, and I write weekly notes on the business side of freelancing.',
      location: 'Ahmedabad, India', country: 'India', industry: 'Software Development', openTo: ['Freelance projects', 'Contract work'],
      interests: ['freelancing', 'react', 'nodejs', 'remotework'],
    },
    {
      name: 'Nina Berg', username: 'ninaberg', email: 'nina.berg@linkup.dev', role: 'user', profileType: 'professional',
      headline: 'Marketing Lead at Lumen Studio',
      about: 'Brand and growth marketing for design-led companies. I believe the best campaigns start with the sales call transcript, not the mood board.',
      location: 'Stockholm, Sweden', country: 'Sweden', industry: 'Marketing', openTo: ['Full-time roles', 'Speaking'],
      interests: ['marketing', 'contentstrategy', 'leadership', 'branding'],
    },
    {
      name: 'Jordan Reed', username: 'jordanreed', email: 'jordan.reed@linkup.dev', role: 'recruiter', profileType: 'recruiter',
      headline: 'Talent Lead at Northwind Labs · Hiring product & engineering',
      about: 'I hire builders for Northwind Labs across Europe and Africa. Transparent process, specific feedback, no ghosting. If we are not a fit today, I will tell you why.',
      location: 'London, United Kingdom', country: 'United Kingdom', industry: 'Software Development', openTo: ['Hiring', 'Mentoring'],
      interests: ['hiring', 'talent', 'careergrowth', 'engineering'],
    },
    {
      name: 'Amara Silva', username: 'amarasilva', email: 'amara.silva@linkup.dev', role: 'recruiter', profileType: 'recruiter',
      headline: 'Senior Recruiter at Vertex Health · Clinical & data teams',
      about: 'Recruiting for teams improving how care teams communicate. Ten years across healthtech and public sector hiring.',
      location: 'São Paulo, Brazil', country: 'Brazil', industry: 'Health Technology', openTo: ['Hiring'],
      interests: ['hiring', 'healthtech', 'data'],
    },
    {
      name: 'Elena Petrova', username: 'elenapetrova', email: 'elena.petrova@linkup.dev', role: 'company_admin', profileType: 'professional',
      headline: 'Head of People at Quantum Forge · Building teams for infrastructure',
      about: 'People leader at Quantum Forge. We are a distributed infrastructure company of 600 people, hiring across engineering, design, and developer experience.',
      location: 'Austin, United States', country: 'United States', industry: 'Cloud Infrastructure', openTo: ['Hiring', 'Speaking'],
      interests: ['hiring', 'leadership', 'cloud', 'careergrowth'],
    },
    {
      name: 'Diego Alvarez', username: 'diegoalvarez', email: 'diego.alvarez@linkup.dev', role: 'company_admin', profileType: 'professional',
      headline: 'Engineering Director at GreenGrid Energy',
      about: 'Engineering leader working on software for renewable energy operations. We build tools that keep wind and solar assets producing safely.',
      location: 'Copenhagen, Denmark', country: 'Denmark', industry: 'Renewable Energy', openTo: ['Hiring'],
      interests: ['sustainability', 'engineering', 'leadership', 'systemdesign'],
    },
    {
      name: 'Sam Whitaker', username: 'samwhitaker', email: 'admin@linkup.dev', role: 'admin', profileType: 'professional',
      headline: 'Platform Administrator at LINKUP',
      about: 'Keeping the LINKUP community safe, useful, and running. Platform operations, moderation policy, and trust.',
      location: 'Remote', country: 'United States', industry: 'Technology', openTo: [],
      interests: ['trustandsafety', 'community'],
    },
  ];

  await makeAssets(people);

  const skillsMap = {
    alexmorgan: [['Product Design', 'Expert'], ['Design Systems', 'Expert'], ['Figma', 'Advanced'], ['Prototyping', 'Advanced'], ['User Research', 'Advanced'], ['Accessibility', 'Advanced']],
    priyasharma: [['React', 'Expert'], ['TypeScript', 'Expert'], ['Tailwind CSS', 'Advanced'], ['Accessibility', 'Advanced'], ['Testing', 'Advanced'], ['Performance Optimization', 'Advanced']],
    marcuschen: [['Product Strategy', 'Advanced'], ['Roadmapping', 'Advanced'], ['User Stories', 'Advanced'], ['Analytics', 'Intermediate'], ['Stakeholder Management', 'Advanced']],
    sofiareyes: [['SQL', 'Expert'], ['Python', 'Advanced'], ['Tableau', 'Advanced'], ['Statistics', 'Advanced'], ['Experimentation', 'Intermediate']],
    danielokafor: [['Node.js', 'Expert'], ['MongoDB', 'Advanced'], ['System Design', 'Advanced'], ['Redis', 'Advanced'], ['AWS', 'Advanced'], ['Docker', 'Advanced']],
    harperlee: [['User Research', 'Expert'], ['Usability Testing', 'Expert'], ['Interviews', 'Advanced'], ['Synthesis', 'Advanced'], ['Figma', 'Intermediate']],
    yukitanaka: [['Python', 'Intermediate'], ['React', 'Intermediate'], ['Machine Learning', 'Beginner'], ['Data Structures', 'Intermediate']],
    omarhaddad: [['JavaScript', 'Intermediate'], ['React', 'Intermediate'], ['Node.js', 'Beginner'], ['Git', 'Intermediate']],
    ravipatel: [['React', 'Expert'], ['Node.js', 'Advanced'], ['AWS', 'Advanced'], ['Freelancing', 'Expert'], ['Client Management', 'Advanced']],
    ninaberg: [['Content Strategy', 'Expert'], ['SEO', 'Advanced'], ['Brand Positioning', 'Advanced'], ['Campaign Analytics', 'Advanced'], ['Lifecycle Marketing', 'Intermediate']],
    jordanreed: [['Technical Recruiting', 'Expert'], ['Interviewing', 'Advanced'], ['Employer Branding', 'Advanced'], ['Talent Strategy', 'Advanced']],
    amarasilva: [['Recruiting', 'Expert'], ['Sourcing', 'Advanced'], ['Candidate Experience', 'Advanced'], ['Healthtech Hiring', 'Advanced']],
    elenapetrova: [['People Operations', 'Expert'], ['Leadership', 'Advanced'], ['Hiring Strategy', 'Expert'], ['Coaching', 'Advanced']],
    diegoalvarez: [['Engineering Leadership', 'Expert'], ['System Design', 'Advanced'], ['Energy Systems', 'Advanced'], ['Hiring', 'Advanced']],
    samwhitaker: [['Trust & Safety', 'Advanced'], ['Community Operations', 'Advanced'], ['Moderation Policy', 'Advanced']],
  };

  const experienceMap = {
    alexmorgan: [
      { title: 'Senior Product Designer', company: 'Quantum Forge', employmentType: 'Full-time', location: 'Berlin, Germany', startDate: new Date('2022-03-01'), current: true, description: 'Leading design systems across Quantum Forge products. Built Flux from a scattered component library into a documented multi-brand system adopted by 40+ practitioners.', skills: ['Design Systems', 'Product Design', 'Accessibility'] },
      { title: 'Product Designer', company: 'Lumen Studio', employmentType: 'Full-time', location: 'Lisbon, Portugal', startDate: new Date('2019-06-01'), endDate: new Date('2022-02-01'), description: 'Shipped end-to-end product work for fintech and climate clients. Introduced a research-to-design handoff that cut rework by roughly a third.', skills: ['Product Design', 'Prototyping', 'User Research'] },
    ],
    priyasharma: [
      { title: 'Senior Frontend Engineer', company: 'Northwind Labs', employmentType: 'Full-time', location: 'Remote', startDate: new Date('2021-08-01'), current: true, description: 'Own the design-system layer in React and TypeScript. Cut interaction latency on the analytics workspace by 45% and led the accessibility remediation programme.', skills: ['React', 'TypeScript', 'Accessibility'] },
      { title: 'Frontend Engineer', company: 'Zeta Commerce', employmentType: 'Full-time', location: 'Bengaluru, India', startDate: new Date('2018-07-01'), endDate: new Date('2021-07-01'), description: 'Built checkout and catalogue experiences for a marketplace with 2M monthly customers.', skills: ['React', 'Testing', 'Performance Optimization'] },
    ],
    marcuschen: [
      { title: 'Product Manager, Clinical Collaboration', company: 'Vertex Health', employmentType: 'Full-time', location: 'Toronto, Canada', startDate: new Date('2021-01-01'), current: true, description: 'Own the clinical messaging roadmap. Led discovery for a handoff tool now used by 120 clinics.', skills: ['Product Strategy', 'Roadmapping', 'User Stories'] },
    ],
    sofiareyes: [
      { title: 'Data Analyst, Experimentation', company: 'Atlas Fintech', employmentType: 'Full-time', location: 'Madrid, Spain', startDate: new Date('2022-05-01'), current: true, description: 'Design and read experiments for the payments team. Built a guardrail metric framework adopted across three product areas.', skills: ['SQL', 'Experimentation', 'Statistics'] },
      { title: 'Business Analyst', company: 'Nova Retail', employmentType: 'Full-time', location: 'Valencia, Spain', startDate: new Date('2019-09-01'), endDate: new Date('2022-04-01'), description: 'Reporting and forecasting for supply-chain operations.', skills: ['SQL', 'Tableau'] },
    ],
    danielokafor: [
      { title: 'Backend Engineer', company: 'Northwind Labs', employmentType: 'Full-time', location: 'Remote', startDate: new Date('2020-02-01'), current: true, description: 'Own the ingestion pipeline handling 40M events per day. Introduced idempotent consumers and a runbook culture.', skills: ['Node.js', 'MongoDB', 'System Design', 'AWS'] },
    ],
    harperlee: [
      { title: 'UX Researcher', company: 'Lumen Studio', employmentType: 'Full-time', location: 'Amsterdam, Netherlands', startDate: new Date('2020-10-01'), current: true, description: 'Run discovery and evaluative research across client programmes. Built a reusable research repository used on every new engagement.', skills: ['User Research', 'Usability Testing', 'Synthesis'] },
    ],
    yukitanaka: [
      { title: 'Software Engineering Intern', company: 'Sakura Systems', employmentType: 'Internship', location: 'Tokyo, Japan', startDate: new Date('2026-06-01'), endDate: new Date('2026-08-31'), description: 'Built internal tooling for a computer-vision annotation team. Reduced review time by 30% with a keyboard-first interface.', skills: ['React', 'Python'] },
    ],
    omarhaddad: [
      { title: 'Junior Developer', company: 'GreenGrid Energy', employmentType: 'Full-time', location: 'Amman, Jordan', startDate: new Date('2026-02-01'), current: true, description: 'Building internal dashboards for operations teams. My first project replaced a spreadsheet workflow used by 60 field engineers.', skills: ['JavaScript', 'React', 'Node.js'] },
    ],
    ravipatel: [
      { title: 'Independent Full-Stack Developer', company: 'Self-employed', employmentType: 'Self-employed', location: 'Remote', startDate: new Date('2020-01-01'), current: true, description: 'Design and ship web applications for early-stage teams. 20+ projects across SaaS, marketplaces, and internal tools.', skills: ['React', 'Node.js', 'AWS'] },
    ],
    ninaberg: [
      { title: 'Marketing Lead', company: 'Lumen Studio', employmentType: 'Full-time', location: 'Stockholm, Sweden', startDate: new Date('2021-04-01'), current: true, description: 'Own positioning, content, and demand generation. Grew inbound qualified leads 2.4x in 18 months without increasing paid spend.', skills: ['Content Strategy', 'SEO', 'Campaign Analytics'] },
    ],
    jordanreed: [
      { title: 'Talent Lead', company: 'Northwind Labs', employmentType: 'Full-time', location: 'London, United Kingdom', startDate: new Date('2021-11-01'), current: true, description: 'Lead hiring for product and engineering across Europe and Africa. Built a structured interview kit and reduced offer decline rate to 8%.', skills: ['Technical Recruiting', 'Employer Branding'] },
    ],
    amarasilva: [
      { title: 'Senior Recruiter', company: 'Vertex Health', employmentType: 'Full-time', location: 'São Paulo, Brazil', startDate: new Date('2022-02-01'), current: true, description: 'Hire clinical operations and data teams across LATAM. Partner with hiring managers on role definition and interview design.', skills: ['Recruiting', 'Candidate Experience'] },
    ],
    elenapetrova: [
      { title: 'Head of People', company: 'Quantum Forge', employmentType: 'Full-time', location: 'Austin, United States', startDate: new Date('2020-05-01'), current: true, description: 'Lead people operations for a distributed company of 600. Built the internal mobility programme and manager development track.', skills: ['People Operations', 'Leadership', 'Hiring Strategy'] },
    ],
    diegoalvarez: [
      { title: 'Engineering Director', company: 'GreenGrid Energy', employmentType: 'Full-time', location: 'Copenhagen, Denmark', startDate: new Date('2021-06-01'), current: true, description: 'Lead platform and operations engineering. Shipped a monitoring system covering 3 GW of renewable assets.', skills: ['Engineering Leadership', 'System Design', 'Energy Systems'] },
    ],
    samwhitaker: [
      { title: 'Platform Administrator', company: 'LINKUP', employmentType: 'Full-time', location: 'Remote', startDate: new Date('2024-01-01'), current: true, description: 'Platform operations, moderation policy, and community health.', skills: ['Trust & Safety', 'Community Operations'] },
    ],
  };

  const educationMap = {
    alexmorgan: [{ institution: 'UdK Berlin', degree: 'BA', field: 'Interaction Design', startDate: new Date('2012-09-01'), endDate: new Date('2016-06-01'), grade: '1.3', activities: 'Design society, student mentorship programme' }],
    priyasharma: [{ institution: 'IIT Delhi', degree: 'B.Tech', field: 'Computer Science', startDate: new Date('2014-07-01'), endDate: new Date('2018-05-01'), grade: '8.9 CGPA', activities: 'Web dev club, hackathon organiser' }],
    marcuschen: [{ institution: 'University of Toronto', degree: 'BCom', field: 'Finance & Economics', startDate: new Date('2011-09-01'), endDate: new Date('2015-06-01'), activities: 'Case competition team' }],
    sofiareyes: [{ institution: 'Universitat de València', degree: 'BSc', field: 'Statistics', startDate: new Date('2014-09-01'), endDate: new Date('2018-06-01'), grade: '8.2' }],
    danielokafor: [{ institution: 'University of Lagos', degree: 'BSc', field: 'Computer Science', startDate: new Date('2013-09-01'), endDate: new Date('2017-07-01'), grade: 'First Class' }],
    harperlee: [{ institution: 'Delft University of Technology', degree: 'MSc', field: 'Design for Interaction', startDate: new Date('2016-09-01'), endDate: new Date('2018-08-01'), grade: '8.5' }],
    yukitanaka: [{ institution: 'The University of Tokyo', degree: 'BSc', field: 'Computer Science', startDate: new Date('2024-04-01'), endDate: new Date('2028-03-31'), grade: 'GPA 3.8/4.0', activities: 'HCI lab, accessibility club' }],
    omarhaddad: [{ institution: 'Jordan University of Science and Technology', degree: 'BSc', field: 'Software Engineering', startDate: new Date('2021-09-01'), endDate: new Date('2025-06-01'), grade: '3.7 GPA' }],
    ravipatel: [{ institution: 'Nirma University', degree: 'B.Tech', field: 'Information Technology', startDate: new Date('2012-07-01'), endDate: new Date('2016-05-01') }],
    ninaberg: [{ institution: 'Stockholm School of Economics', degree: 'MSc', field: 'Business & Management', startDate: new Date('2014-09-01'), endDate: new Date('2016-06-01') }],
    jordanreed: [{ institution: 'University of Manchester', degree: 'BA', field: 'Sociology', startDate: new Date('2010-09-01'), endDate: new Date('2013-06-01') }],
    amarasilva: [{ institution: 'Universidade de São Paulo', degree: 'BA', field: 'Psychology', startDate: new Date('2010-02-01'), endDate: new Date('2014-12-01') }],
    elenapetrova: [{ institution: 'Sofia University', degree: 'MA', field: 'Organizational Psychology', startDate: new Date('2008-09-01'), endDate: new Date('2010-06-01') }],
    diegoalvarez: [{ institution: 'Technical University of Denmark', degree: 'MSc', field: 'Electrical Engineering', startDate: new Date('2007-09-01'), endDate: new Date('2009-06-01') }],
    samwhitaker: [{ institution: 'Arizona State University', degree: 'BA', field: 'Communication', startDate: new Date('2010-08-01'), endDate: new Date('2014-05-01') }],
  };

  const createdUsers = {};
  for (const p of people) {
    const u = await User.create({
      ...p,
      emailVerified: true,
      onboardingComplete: true,
      onboardingStep: 8,
      passwordHash,
      education: educationMap[p.username] || [],
      experience: experienceMap[p.username] || [],
      skills: (skillsMap[p.username] || []).map(([name, level]) => ({ name, level, category: 'Professional', endorsements: [] })),
      stats: { connectionCount: 0, followerCount: 0, followingCount: 0, profileViews: 0, postImpressions: 0, searchAppearances: rand(20, 90) },
      settings: {},
      premium: { plan: ['priyasharma', 'marcuschen'].includes(p.username) ? 'premium' : 'free', since: ['priyasharma', 'marcuschen'].includes(p.username) ? daysAgo(40) : undefined },
    });
    createdUsers[p.username] = u;
  }

  // extra profile richness
  const alex = createdUsers.alexmorgan;
  alex.projects.push(
    { title: 'Flux Design System 2.0', description: 'A multi-brand design system covering 9 products. Token pipeline, accessibility annotations, and contribution guidelines.', technologies: ['Figma', 'Storybook', 'Style Dictionary'], url: 'https://example.com/flux', repoUrl: '', startDate: new Date('2023-01-01'), endDate: new Date('2024-09-30') },
    { title: 'Civic Transit Map', description: 'A volunteer accessibility project mapping step-free routes across 40 stations.', technologies: ['Figma', 'Mapbox'], url: 'https://example.com/transit', startDate: new Date('2021-05-01') }
  );
  alex.certifications.push({ name: 'Google UX Design Certificate', organization: 'Google', issueDate: new Date('2020-02-01'), credentialId: 'GUX-2020-8841', credentialUrl: 'https://example.com/credentials/gux' });
  alex.achievements.push(
    { type: 'Award', title: 'Design Systems Trailblazer', organization: 'DesignOps Summit', date: new Date('2024-10-15'), description: 'Recognised for the Flux contribution model.' },
    { type: 'Publication', title: 'Designing for the third iteration', organization: 'Smashing Magazine', date: new Date('2023-07-10') },
    { type: 'Language', title: 'German (fluent)', organization: 'CEFR C1', date: new Date('2018-01-01') }
  );
  alex.recommendations.push({ from: createdUsers.priyasharma._id, text: 'Alex makes design systems feel less like a library and more like a product. The documentation and office hours changed how our team ships.', relationship: 'Worked together on the Flux design system', createdAt: daysAgo(35) });
  alex.recommendations.push({ from: createdUsers.marcuschen._id, text: 'One of the few designers I have worked with who can hold the system view and the specific user problem in their head at the same time.', relationship: 'Cross-functional partner', createdAt: daysAgo(80) });
  await alex.save();

  createdUsers.priyasharma.certifications.push({ name: 'IAAP Certified Professional in Accessibility Core Competencies', organization: 'IAAP', issueDate: new Date('2022-08-01'), credentialId: 'CPACC-1192' });
  createdUsers.priyasharma.achievements.push({ type: 'Hackathon', title: 'Winner — Global Accessibility Hack', organization: 'A11y Collective', date: new Date('2023-11-20') });
  await createdUsers.priyasharma.save();

  const companiesData = [
    {
      name: 'Northwind Labs', slug: 'northwind-labs', admin: createdUsers.jordanreed._id, industry: 'Software Development', size: '201-500 employees', headquarters: 'Berlin, Germany', founded: '2015',
      description: 'Northwind Labs builds data products for logistics and climate teams. We are a remote-first company of 320 people across 24 countries, shipping tools that make complex operations legible.',
      specialties: ['Data platforms', 'Logistics software', 'Climate analytics', 'Design systems'], verified: true, followers: [createdUsers.priyasharma._id, createdUsers.alexmorgan._id, createdUsers.marcuschen._id, createdUsers.yukitanaka._id, createdUsers.ravipatel._id, createdUsers.harperlee._id],
    },
    {
      name: 'Vertex Health', slug: 'vertex-health', admin: createdUsers.amarasilva._id, industry: 'Health Technology', size: '51-200 employees', headquarters: 'Boston, United States', founded: '2018',
      description: 'Vertex Health builds collaboration software for clinical teams. Our tools help care teams coordinate handoffs without adding another layer of admin work.',
      specialties: ['Clinical collaboration', 'Healthcare interoperability', 'Patient handoff', 'Health data'], verified: true, followers: [createdUsers.marcuschen._id, createdUsers.sofiareyes._id, createdUsers.harperlee._id, createdUsers.alexmorgan._id],
    },
    {
      name: 'Quantum Forge', slug: 'quantum-forge', admin: createdUsers.elenapetrova._id, industry: 'Cloud Infrastructure', size: '501-1000 employees', headquarters: 'Austin, United States', founded: '2013',
      description: 'Quantum Forge provides cloud infrastructure tooling for teams that run high-scale workloads. We care about boring reliability, clear interfaces, and developer experience.',
      specialties: ['Cloud infrastructure', 'Developer tools', 'Observability', 'Edge computing'], verified: true, followers: [createdUsers.alexmorgan._id, createdUsers.danielokafor._id, createdUsers.priyasharma._id, createdUsers.ravipatel._id, createdUsers.sofiareyes._id],
    },
    {
      name: 'Lumen Studio', slug: 'lumen-studio', admin: createdUsers.ninaberg._id, industry: 'Design', size: '11-50 employees', headquarters: 'Lisbon, Portugal', founded: '2016',
      description: 'Lumen is an independent design studio partnering with climate, health, and fintech teams. Small team, senior craft, no hand-offs to a mystery department.',
      specialties: ['Product design', 'Research', 'Brand systems', 'Design operations'], verified: false, followers: [createdUsers.alexmorgan._id, createdUsers.harperlee._id, createdUsers.marcuschen._id, createdUsers.yukitanaka._id],
    },
    {
      name: 'Atlas Fintech', slug: 'atlas-fintech', admin: createdUsers.samwhitaker._id, industry: 'Financial Services', size: '1001-5000 employees', headquarters: 'Singapore', founded: '2011',
      description: 'Atlas builds payment and treasury infrastructure for growing businesses across Asia-Pacific. Regulated, reliable, and slightly obsessed with reconciliation.',
      specialties: ['Payments', 'Treasury', 'Risk analytics', 'Financial infrastructure'], verified: true, followers: [createdUsers.sofiareyes._id, createdUsers.danielokafor._id, createdUsers.marcuschen._id],
    },
    {
      name: 'GreenGrid Energy', slug: 'greengrid-energy', admin: createdUsers.diegoalvarez._id, industry: 'Renewable Energy', size: '201-500 employees', headquarters: 'Copenhagen, Denmark', founded: '2017',
      description: 'GreenGrid operates software and field systems for wind and solar portfolios. Our platform monitors 3 GW of renewable assets across Northern Europe.',
      specialties: ['Renewable operations', 'Energy monitoring', 'Field tooling', 'Sustainability data'], verified: true, followers: [createdUsers.omarhaddad._id, createdUsers.danielokafor._id, createdUsers.elenapetrova._id],
    },
  ];

  const companies = {};
  const companyCovers = {};
  for (let i = 0; i < companiesData.length; i += 1) {
    const c = companiesData[i];
    const logoFile = `seed-logo-${c.slug}.svg`;
    const coverFile = `seed-company-${c.slug}.svg`;
    writeAbstract(path.join(uploads, 'covers', logoFile), palettes[(i + 3) % palettes.length], c.name.split(' ').map((w) => w[0]).join(''), 'logo');
    writeAbstract(path.join(uploads, 'covers', coverFile), palettes[(i + 5) % palettes.length], c.name, 'cover');
    const company = await Company.create({
      ...c,
      logo: `/uploads/covers/${logoFile}`,
      cover: `/uploads/covers/${coverFile}`,
      followerCount: c.followers.length,
      website: `https://example.com/${c.slug}`,
    });
    companies[c.slug] = company;
    companyCovers[c.slug] = company.cover;
  }

  // link employees / company admins
  const companyLinks = {
    jordanreed: 'northwind-labs', priyasharma: 'northwind-labs', danielokafor: 'northwind-labs',
    amarasilva: 'vertex-health', marcuschen: 'vertex-health',
    elenapetrova: 'quantum-forge', alexmorgan: 'quantum-forge',
    ninaberg: 'lumen-studio', harperlee: 'lumen-studio',
    sofiareyes: 'atlas-fintech',
    diegoalvarez: 'greengrid-energy', omarhaddad: 'greengrid-energy',
  };
  for (const [username, slug] of Object.entries(companyLinks)) {
    createdUsers[username].companyId = companies[slug]._id;
    await createdUsers[username].save();
  }

  // company reviews
  for (const [slug, company] of Object.entries(companies)) {
    const reviewers = Object.values(createdUsers).filter((u) => String(u.companyId) !== String(company._id)).slice(0, 3);
    company.reviews = reviewers.map((u, idx) => ({
      user: u._id,
      rating: [5, 4, 4][idx],
      title: ['Strong craft, clear process', 'Thoughtful team, fast pace', 'Good place to grow'][idx],
      body: [
        'Clear scope, senior collaborators, and a process that respects the work.',
        'High standards and honest feedback. You will ship real things, not slideware.',
        'Good mentorship and a healthy amount of autonomy for the stage of the company.',
      ][idx],
      createdAt: daysAgo(40 + idx * 15),
    }));
    await company.save();
  }

  const jobsData = [
    { slug: 'northwind-labs', title: 'Product Designer', workplace: 'Remote', type: 'Full-time', level: 'Mid-Senior level', location: 'Remote — Europe', min: 70000, max: 95000, easy: true, skills: ['Product Design', 'Figma', 'Design Systems', 'User Research'], days: 2, questions: [{ question: 'Link a case study you are proud of.', required: true }] },
    { slug: 'northwind-labs', title: 'Backend Engineer (Node.js)', workplace: 'Hybrid', type: 'Full-time', level: 'Mid-Senior level', location: 'Berlin, Germany', min: 80000, max: 110000, easy: true, skills: ['Node.js', 'MongoDB', 'AWS', 'System Design'], days: 4 },
    { slug: 'northwind-labs', title: 'Machine Learning Engineer', workplace: 'Remote', type: 'Full-time', level: 'Mid-Senior level', location: 'Remote — Global', min: 110000, max: 145000, easy: false, skills: ['Python', 'Machine Learning', 'MLOps', 'PyTorch'], days: 7 },
    { slug: 'quantum-forge', title: 'Senior Frontend Engineer', workplace: 'Remote', type: 'Full-time', level: 'Mid-Senior level', location: 'Remote — US/EU', min: 120000, max: 155000, easy: true, skills: ['React', 'TypeScript', 'Accessibility', 'Testing'], days: 1, questions: [{ question: 'Describe an accessibility issue you fixed in production.', required: true }, { question: 'What is your notice period?', required: false }] },
    { slug: 'quantum-forge', title: 'DevOps Engineer', workplace: 'On-site', type: 'Full-time', level: 'Associate', location: 'Austin, United States', min: 95000, max: 130000, easy: true, skills: ['Kubernetes', 'Terraform', 'AWS', 'Docker'], days: 6 },
    { slug: 'quantum-forge', title: 'Design Systems Engineer', workplace: 'Remote', type: 'Contract', level: 'Mid-Senior level', location: 'Remote — Global', min: 90000, max: 120000, easy: true, skills: ['React', 'Design Systems', 'Storybook', 'TypeScript'], days: 9 },
    { slug: 'vertex-health', title: 'Data Analyst', workplace: 'Hybrid', type: 'Full-time', level: 'Associate', location: 'Boston, United States', min: 75000, max: 98000, easy: true, skills: ['SQL', 'Python', 'Tableau', 'Experimentation'], days: 3 },
    { slug: 'vertex-health', title: 'Product Manager, Clinical Tools', workplace: 'Remote', type: 'Full-time', level: 'Mid-Senior level', location: 'Remote — North America', min: 115000, max: 140000, easy: false, skills: ['Product Strategy', 'Healthcare', 'User Stories', 'Analytics'], days: 5 },
    { slug: 'vertex-health', title: 'Clinical Operations Associate', workplace: 'On-site', type: 'Full-time', level: 'Entry level', location: 'Boston, United States', min: 55000, max: 70000, easy: true, skills: ['Healthcare', 'Operations', 'Communication'], days: 11 },
    { slug: 'lumen-studio', title: 'UX Researcher', workplace: 'Hybrid', type: 'Full-time', level: 'Mid-Senior level', location: 'Lisbon, Portugal', min: 48000, max: 62000, easy: true, skills: ['User Research', 'Usability Testing', 'Synthesis'], days: 8 },
    { slug: 'lumen-studio', title: 'Senior Product Designer', workplace: 'Hybrid', type: 'Full-time', level: 'Mid-Senior level', location: 'Lisbon, Portugal', min: 52000, max: 68000, easy: true, skills: ['Product Design', 'Figma', 'Prototyping', 'Design Systems'], days: 2 },
    { slug: 'greengrid-energy', title: 'Junior Software Engineer', workplace: 'On-site', type: 'Full-time', level: 'Entry level', location: 'Copenhagen, Denmark', min: 42000, max: 52000, easy: true, skills: ['JavaScript', 'React', 'Node.js'], days: 4 },
    { slug: 'greengrid-energy', title: 'Engineering Manager, Platform', workplace: 'Hybrid', type: 'Full-time', level: 'Director', location: 'Copenhagen, Denmark', min: 95000, max: 120000, easy: false, skills: ['Engineering Leadership', 'System Design', 'Hiring'], days: 14 },
    { slug: 'atlas-fintech', title: 'Financial Data Analyst', workplace: 'On-site', type: 'Full-time', level: 'Associate', location: 'Singapore', min: 70000, max: 90000, easy: true, skills: ['SQL', 'Financial Analysis', 'Python'], days: 10 },
  ];

  const jobs = [];
  for (const j of jobsData) {
    const company = companies[j.slug];
    const job = await Job.create({
      company: company._id,
      recruiter: company.admin,
      title: j.title,
      description: `We are hiring a ${j.title} to join ${company.name}.\n\nYou will work with a small, senior team on problems that matter to our customers. We value clear writing, thoughtful trade-offs, and shipping in small increments. This role is ${j.workplace.toLowerCase()} and based in ${j.location}.`,
      responsibilities: [
        'Own meaningful work end to end, from problem framing to delivery',
        'Collaborate closely with product, design, and engineering partners',
        'Write clearly about decisions, trade-offs, and outcomes',
        'Improve the team’s craft through reviews, documentation, and mentoring',
      ],
      qualifications: [
        `Experience relevant to ${j.skills[0]} and ${j.skills[1]}`,
        'Strong communication and a bias toward practical solutions',
        'Comfort working with ambiguity and real constraints',
        'A portfolio or examples of work you can discuss in detail',
      ],
      skills: j.skills,
      location: j.location,
      workplace: j.workplace,
      employmentType: j.type,
      experienceLevel: j.level,
      industry: company.industry,
      salaryMin: j.min,
      salaryMax: j.max,
      currency: 'USD',
      easyApply: j.easy,
      status: 'open',
      deadline: daysAhead(20 + j.days),
      questions: j.questions || [],
      viewCount: rand(120, 950),
      clickCount: rand(40, 260),
    });
    const d = daysAgo(j.days);
    await backdate(Job, job._id, d);
    jobs.push(job);
  }

  // events
  const eventsData = [
    { title: 'Designing for Trust — a product design webinar', category: 'Webinar', organizer: 'alexmorgan', company: 'lumen-studio', days: 5, duration: 1.5, online: true, location: 'Online', desc: 'A practical conversation about designing products that earn trust: consent, clarity, and the small interface decisions that matter. Includes a live teardown of three onboarding flows.', attendees: ['alexmorgan', 'priyasharma', 'harperlee', 'ninaberg', 'yukitanaka', 'marcuschen'] },
    { title: 'Frontend Performance Clinic', category: 'Workshop', organizer: 'priyasharma', company: 'northwind-labs', days: 8, duration: 2, online: true, location: 'Online', desc: 'Bring a slow page and leave with a plan. We will profile real examples, discuss rendering budgets, and cover the metrics that actually correlate with user experience.', attendees: ['priyasharma', 'danielokafor', 'yukitanaka', 'ravipatel', 'omarhaddad'] },
    { title: 'Product & Data Career Fair', category: 'Career Fair', organizer: 'jordanreed', company: 'northwind-labs', days: 12, duration: 3, online: true, location: 'Online', desc: 'Meet hiring teams from Northwind Labs, Vertex Health, and Quantum Forge. Short intros, real roles, and no cattle-call queues. Bring questions about process and team structure.', attendees: ['jordanreed', 'amarasilva', 'elenapetrova', 'yukitanaka', 'omarhaddad', 'sofiareyes'] },
    { title: 'AI Products Meetup — Lisbon', category: 'Meetup', organizer: 'marcuschen', company: 'vertex-health', days: 15, duration: 2, online: false, location: 'Lisbon, Portugal', desc: 'An evening of short talks on building AI features that people can trust. Two product case studies, one security perspective, and plenty of time for discussion.', attendees: ['marcuschen', 'harperlee', 'sofiareyes', 'ninaberg'] },
    { title: 'Hack for Climate — 48h Hackathon', category: 'Hackathon', organizer: 'diegoalvarez', company: 'greengrid-energy', days: 22, duration: 48, online: true, location: 'Hybrid — Copenhagen & Online', desc: 'Build tools for a cleaner grid. Teams of 2–5, mentors from GreenGrid engineering, and a demo day judged by operators and engineers. All experience levels welcome.', attendees: ['diegoalvarez', 'omarhaddad', 'danielokafor', 'yukitanaka', 'priyasharma'] },
  ];
  const events = [];
  for (let i = 0; i < eventsData.length; i += 1) {
    const e = eventsData[i];
    const file = `seed-event-${i + 1}.svg`;
    writeAbstract(path.join(uploads, 'covers', file), palettes[(i + 1) % palettes.length], e.title, 'cover');
    const event = await Event.create({
      title: e.title,
      slug: e.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      description: e.desc,
      category: e.category,
      cover: `/uploads/covers/${file}`,
      startsAt: daysAhead(e.days, 10),
      endsAt: new Date(daysAhead(e.days, 10).getTime() + e.duration * 3600000),
      location: e.location,
      online: e.online,
      link: e.online ? 'https://example.com/linkup/events' : '',
      organizer: createdUsers[e.organizer]._id,
      company: companies[e.company]._id,
      attendees: e.attendees.map((u, idx) => ({ user: createdUsers[u]._id, status: idx < 4 ? 'going' : 'interested' })),
    });
    events.push(event);
  }

  // groups
  const groupsData = [
    { name: 'Design Systems Guild', privacy: 'public', owner: 'alexmorgan', category: 'Design', desc: 'A practical community for people building and maintaining design systems. Share documentation patterns, contribution models, and the mistakes that taught you the most.', rules: ['Be specific and generous with context', 'No recruiting spam', 'Credit sources'], members: ['alexmorgan', 'priyasharma', 'harperlee', 'ninaberg', 'marcuschen', 'yukitanaka', 'ravipatel'] },
    { name: 'Frontend Builders', privacy: 'public', owner: 'priyasharma', category: 'Engineering', desc: 'React, TypeScript, accessibility, and performance. A place to trade implementation details and ask the questions that are too small for a blog post.', rules: ['Include code or a reproduction when asking for help', 'No low-effort self-promotion'], members: ['priyasharma', 'danielokafor', 'ravipatel', 'omarhaddad', 'yukitanaka'] },
    { name: 'Data & Decisions', privacy: 'public', owner: 'sofiareyes', category: 'Data', desc: 'For analysts and product people who want better questions, not just bigger dashboards. Experiments, metrics, and decision hygiene.', rules: ['Show your assumptions', 'No vendor pitch threads'], members: ['sofiareyes', 'marcuschen', 'danielokafor', 'alexmorgan'] },
    { name: 'Product Thinkers', privacy: 'private', owner: 'marcuschen', category: 'Product', desc: 'A small, private group for candid conversations about product leadership, org design, and the parts of the job nobody puts in a talk.', rules: ['What is shared here stays here', 'Be candid, not unkind'], members: ['marcuschen', 'alexmorgan', 'harperlee'] },
    { name: 'Remote Career Club', privacy: 'public', owner: 'ravipatel', category: 'Career', desc: 'Practical support for building a career across borders. Portfolio reviews, async interview prep, and honest notes on contracts and rates.', rules: ['No DM recruiting without context', 'Share the outcome when you ask for advice'], members: ['ravipatel', 'omarhaddad', 'yukitanaka', 'danielokafor', 'priyasharma', 'ninaberg'] },
  ];
  const groups = [];
  for (let i = 0; i < groupsData.length; i += 1) {
    const g = groupsData[i];
    const file = `seed-group-${i + 1}.svg`;
    writeAbstract(path.join(uploads, 'covers', file), palettes[(i + 4) % palettes.length], g.name, 'cover');
    const group = await Group.create({
      name: g.name,
      slug: g.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      description: g.desc,
      cover: `/uploads/covers/${file}`,
      privacy: g.privacy,
      rules: g.rules,
      category: g.category,
      owner: createdUsers[g.owner]._id,
      members: g.members.map((u) => ({ user: createdUsers[u]._id, role: u === g.owner ? 'owner' : ['priyasharma', 'harperlee'].includes(u) && u !== g.owner ? 'moderator' : 'member', status: 'active' })),
    });
    if (g.name === 'Product Thinkers') group.members.push({ user: createdUsers.yukitanaka._id, role: 'member', status: 'pending' });
    await group.save();
    groups.push(group);
  }

  // articles
  const articlesData = [
    { author: 'alexmorgan', title: 'Design systems that survive the reorg', subtitle: 'The system is not the Figma file. It is the agreement about how decisions get made.', category: 'Design', tags: ['designsystems', 'design', 'leadership'], days: 3, views: 1840, cover: 0, content: `<p>Every design system eventually meets an org chart. Teams merge, a champion leaves, and the tidy component library starts to drift from what the product actually ships.</p><h2>Build for the second owner</h2><p>The first version of a system reflects the people who built it. The second version reflects the organisation that has to maintain it. Document the <em>why</em>, not just the <em>what</em>. If a decision only makes sense inside one person's head, it is not a system yet.</p><h2>Make contribution boring</h2><p>The healthiest systems I have worked on made contribution predictable: a short proposal, a review SLA, and a clear owner. The goal is not to attract heroic contributors. It is to make small, ordinary improvements the path of least resistance.</p><h2>Measure adoption by outcomes</h2><p>Component counts are a weak signal. Ask instead: how long does it take a new team to ship an accessible flow? How many design QA issues are system-level? Those questions connect the system to the work people actually care about.</p><blockquote>The best systems feel less like a gate and more like a shortcut.</blockquote><p>If your system is surviving reorgs, it is probably because the agreements are legible, the ownership is clear, and the documentation respects the reader. That is unglamorous work. It is also the whole job.</p>` },
    { author: 'priyasharma', title: 'Accessibility is a performance feature', subtitle: 'The audits that change products are the ones tied to real user journeys, not the ones that end in a spreadsheet.', category: 'Engineering', tags: ['accessibility', 'frontend', 'performance'], days: 6, views: 2210, cover: 2, content: `<p>Accessibility work gets postponed because it is framed as compliance. The framing is wrong. Most accessibility improvements also improve performance, clarity, and resilience for every user.</p><h2>Start with the slow path</h2><p>Keyboard users experience latency differently: every extra tab stop is a cost, and every focus trap is a failure. Fixing focus order often surfaces render thrash and unnecessary re-mounts that also slow down pointer interactions.</p><h2>Semantics are a caching strategy for understanding</h2><p>When you use the right element, you inherit behaviour from the platform: labels, states, activation, and assistive technology. The more you reimplement, the more code you own and the more edge cases you debug.</p><h2>A practical audit</h2><ul><li>Navigate the primary flow with a keyboard only.</li><li>Zoom to 200% and check for clipped content.</li><li>Run a screen reader through the highest-traffic page.</li><li>Measure interaction latency on a mid-range device.</li></ul><p>None of these require a specialist to start. They require someone with enough context to care about the next person who has to use the product.</p>` },
    { author: 'marcuschen', title: 'Roadmaps are hypotheses, not promises', subtitle: 'If the roadmap cannot change, it is not a plan. It is a press release.', category: 'Product', tags: ['productmanagement', 'leadership', 'careergrowth'], days: 10, views: 1450, cover: 5, content: `<p>Roadmaps become dishonest when teams treat them as commitments made before the learning happens. A better frame: the roadmap is a portfolio of hypotheses about what will move the outcome.</p><h2>Publish the assumptions</h2><p>For each initiative, write down what must be true for it to work. When an assumption breaks, you have a reason to change course that is easy to explain to stakeholders.</p><h2>Separate confidence from importance</h2><p>Some work is important and uncertain. Some is important and well-understood. Treating them the same creates false precision. Label confidence explicitly and revisit it at a fixed cadence.</p><h2>Make trade-offs visible</h2><p>The most useful roadmap conversation is not "when will this be done?" It is "what will we stop doing to make room for this?" If that question has no answer, the plan is fiction.</p>` },
    { author: 'sofiareyes', title: 'Five metrics that quietly lie to you', subtitle: 'Averages hide the people you are failing. Session counts hide the people who left. Vanity is comfortable.', category: 'Data', tags: ['analytics', 'data', 'productmanagement'], days: 13, views: 980, cover: 3, content: `<p>Metrics are models of the world, and every model leaves something out. Here are five that mislead more often than they inform.</p><h2>1. The average</h2><p>A mean over a skewed distribution describes almost no one. Look at the distribution and at the tail you care about.</p><h2>2. Sessions per user</h2><p>More sessions can mean engagement or confusion. Pair it with task completion.</p><h2>3. Time on page</h2><p>Long time on page is ambiguous: reading, waiting, or stuck.</p><h2>4. Survey satisfaction</h2><p>Who responds? Usually the people with the strongest opinions and the most time.</p><h2>5. Conversion rate without a denominator</h2><p>Always ask: who was eligible, and who was excluded before the funnel started?</p><p>The fix is not more dashboards. It is better questions and a willingness to look at the uncomfortable segment.</p>` },
    { author: 'harperlee', title: 'Research at speed without cutting the corners that matter', subtitle: 'You can compress a study. You cannot compress the thinking that turns observations into decisions.', category: 'Design', tags: ['uxresearch', 'design', 'productdesign'], days: 17, views: 1310, cover: 1, content: `<p>Teams often ask for fast research. What they usually need is a fast decision with enough evidence to act responsibly.</p><h2>Narrow the question</h2><p>Five interviews can answer "where do people get stuck in this flow?" They cannot answer "should we build this product?" Be explicit about the decision the study will support.</p><h2>Use the team as an instrument</h2><p>Have engineers and product managers observe raw sessions. Summaries lose the hesitation and the workaround that reveal the real problem.</p><h2>Ship the evidence, not just the recommendation</h2><p>A short clip, a verbatim quote, and a clear implication travel further than a 40-slide report. Make it easy for the team to reuse what you learned.</p><blockquote>Speed comes from removing hand-offs, not from removing thought.</blockquote>` },
    { author: 'ninaberg', title: 'Content that earns trust in a skeptical feed', subtitle: 'People do not want more content. They want a reason to believe you.', category: 'Marketing', tags: ['contentstrategy', 'marketing', 'branding'], days: 21, views: 760, cover: 4, content: `<p>Every feed is crowded with advice. The content that survives is specific, honest, and useful before it is promotional.</p><h2>Start with the sales call</h2><p>The questions prospects actually ask are better content briefs than any keyword tool. Write the answer you wish you had sent two weeks ago.</p><h2>Show the work</h2><p>Process and trade-offs build trust faster than results-only case studies. Readers can learn from a decision even if their context is different.</p><h2>Have a point of view</h2><p>Neutral content is forgettable. Say what you believe, and be precise about the conditions where it is true.</p>` },
  ];
  const articles = [];
  for (const a of articlesData) {
    const slug = a.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const cover = `/uploads/posts/${['seed-flux.svg', 'seed-research.svg', 'seed-accessibility.svg', 'seed-metrics.svg', 'seed-offsite.svg', 'seed-launch.svg'][a.cover]}`;
    const article = await Article.create({
      author: createdUsers[a.author]._id,
      title: a.title,
      slug,
      subtitle: a.subtitle,
      cover,
      content: a.content,
      tags: a.tags,
      category: a.category,
      readMinutes: Math.max(2, Math.round(a.content.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 220)),
      views: a.views,
      status: 'published',
      publishedAt: daysAgo(a.days),
      likeCount: rand(18, 140),
      commentCount: 0,
    });
    await backdate(Article, article._id, daysAgo(a.days));
    articles.push(article);
  }

  // posts
  const image = (name) => [{ url: `/uploads/posts/${name}`, type: 'image/svg+xml', name }];
  const postsData = [
    { author: 'priyasharma', days: 0, hours: 2, content: 'Shipped a tiny thing that made a big difference: we replaced three different focus styles with one token-driven ring and added a regression test.\n\nResult: keyboard bugs in the design system dropped from 11 open issues to 2, and the fix touched no product logic.\n\nAccessibility work compounds when you put it in the system instead of the sprint. #accessibility #designsystems #frontend', media: image('seed-accessibility.svg'), reactions: ['insightful', 'like', 'support', 'like', 'celebrate'], comments: [['alexmorgan', 'The regression test is the real win here. Systems only hold when the guardrails do.'], ['danielokafor', 'We did something similar for API error states. The shared default removed a whole class of bugs.']] },
    { author: 'alexmorgan', days: 1, hours: 3, content: 'After 18 months, Flux 2.0 is live across all nine Quantum Forge products.\n\nThe part I am most proud of is not the component count. It is that a team can now propose a change, get a review, and ship it without waiting for the design systems team to become available.\n\nSome numbers from the migration: 34% fewer design QA issues, 2.1 days faster from spec to accessible flow, and zero new accessible-name regressions.\n\nFull write-up coming soon. For now: thank you to the 14 people who filed the deeply unglamorous documentation fixes. #designsystems #productdesign #accessibility', media: image('seed-flux.svg'), reactions: ['celebrate', 'like', 'love', 'support', 'insightful', 'like'], comments: [['harperlee', 'The contribution model is the underrated part. Congrats to the whole team.'], ['priyasharma', 'Flux made our React migration dramatically less painful. Thank you for the docs.'], ['marcuschen', 'This is the kind of infrastructure work that never gets a launch party. Well done.']] },
    { author: 'marcuschen', days: 2, hours: 1, content: 'A question I keep coming back to with product teams: when you say a feature is “priority,” what are you willing to stop doing to make room for it?\n\nIf the answer is “nothing,” it is not a priority. It is an addition.\n\nCurious how other PMs handle this with leadership. #productmanagement #leadership', poll: { question: 'How do you make trade-offs visible?', options: ['Publish a “not now” list', 'Capacity-based planning', 'Explicit opportunity cost in every doc', 'We do not, and it hurts'] }, reactions: ['like', 'insightful', 'like', 'support'], comments: [['alexmorgan', 'The not-now list is powerful if it is reviewed, not just written.'], ['sofiareyes', 'Capacity-based planning only works when the capacity estimate is honest. Ours was fiction for a year.']] },
    { author: 'danielokafor', days: 3, hours: 5, content: 'We deleted 4,000 lines of “helpful” retry logic last week and the ingestion pipeline became more reliable.\n\nWhat replaced it: idempotency keys, a dead-letter topic, and a runbook that a new engineer can follow at 2am.\n\nThe lesson is not “less code.” It is that reliability lives in explicit contracts, not in hopeful loop conditions. #backend #systemdesign #nodejs', reactions: ['insightful', 'like', 'celebrate', 'insightful', 'like'], comments: [['priyasharma', '“Hopeful loop conditions” is a perfect description.'], ['diegoalvarez', 'The 2am runbook test is underused. If it only works when the author is awake, it is not a runbook.']] },
    { author: 'yukitanaka', days: 4, hours: 2, content: 'Excited to share that I will be joining Northwind Labs as a software engineering intern this summer!\n\nI will be working with the data platform team on internal tooling. A huge thank you to Priya Sharma and Daniel Okafor for the conversations that helped me understand what the team is building — and to everyone here who gave feedback on my accessibility map project.\n\nTo other students: the project you think is too small is often the best thing to talk about. #careergrowth #internship #frontend', reactions: ['celebrate', 'like', 'love', 'support', 'celebrate', 'like'], comments: [['priyasharma', 'Looking forward to having you on the team, Yuki! Your accessibility work is genuinely strong.'], ['omarhaddad', 'Congrats! This gives me hope for my own search.'], ['jordanreed', 'Welcome aboard. The team is lucky to have you.']] },
    { author: 'sofiareyes', days: 5, hours: 4, content: 'Reminder that “statistically significant” is not the same as “worth shipping.”\n\nWe ran an experiment last quarter with a p-value of 0.01 and a lift of 0.3%. It would have taken eight engineer-weeks to ship and added two new edge cases to reconciliation.\n\nSignificant effect. Bad decision.\n\nWrite down your decision threshold before you look at the data. #data #analytics #experimentation', media: image('seed-metrics.svg'), reactions: ['insightful', 'like', 'support', 'insightful'], comments: [['marcuschen', 'Pre-registering the threshold is the whole game. We started doing this and the number of “urgent” wins dropped sharply.'], ['alexmorgan', 'The edge cases are part of the effect size. We keep forgetting that.']] },
    { author: 'harperlee', days: 6, hours: 1, content: 'Ran six usability sessions on a flow the team was sure was “obvious.”\n\nFive of six participants missed the primary action. The sixth found it by accident while trying to close the page.\n\nThe fix was not a bigger button. It was moving the action into the place where people were already looking.\n\nThis is why we test the boring flows. #uxresearch #productdesign #design', media: image('seed-research.svg'), reactions: ['like', 'insightful', 'like', 'support', 'love'], comments: [['alexmorgan', 'The “found it while trying to leave” detail is chefs kiss.'], ['ninaberg', 'We had the same result on a pricing page. The team was certain.']] },
    { author: 'ninaberg', days: 7, hours: 3, content: 'Unpopular marketing opinion: your best-performing case study is probably the one where something went wrong.\n\nEveryone publishes the winning campaign. Nobody publishes the launch that underperformed, the message that confused the market, or the channel that looked good until you counted retention.\n\nThe honest version is more useful, and it builds more trust. #marketing #contentstrategy #branding', reactions: ['like', 'support', 'insightful'], comments: [['marcuschen', 'Agree. The post-mortem format works for marketing too.'], ['alexmorgan', 'And it gives prospects a realistic picture of what working with you is like.']] },
    { author: 'omarhaddad', days: 8, hours: 6, content: 'Three months into my first developer job and I finally understand why everyone says “read the error message.”\n\nMy first production bug was a date format. My second was a timezone. I am sensing a theme.\n\nSomething I wish I had known earlier: write down the fix and why it happened, even if it is embarrassing. My notes have already saved me twice. #careergrowth #javascript #learning', reactions: ['like', 'support', 'celebrate', 'like'], comments: [['danielokafor', 'Timezones are a career-long opponent. You are in good company.'], ['jordanreed', 'Love the learning-in-public approach. This is exactly what hiring teams like to see.']] },
    { author: 'ravipatel', days: 9, hours: 2, content: 'Freelance lesson from this year: the scope document is not bureaucracy. It is the thing that lets you be generous later.\n\nWhen the boundary is clear, you can say yes to the small extra thing without resenting it. When it is vague, every request feels like a threat.\n\nOne page, five bullets, reviewed before work starts. That is the whole system. #freelancing #remotework #careergrowth', reactions: ['like', 'insightful', 'support', 'like', 'like'], comments: [['ninaberg', 'This applies to agency work too. The vague scope always becomes someone else’s emergency.']] },
    { author: 'jordanreed', days: 1, hours: 8, content: 'We are hiring a Product Designer at Northwind Labs. Remote across Europe, partnering with a genuinely senior product and engineering team.\n\nWhat I can tell you about the process: portfolio review with the design lead, a paid work sample, and a team conversation. Two weeks end to end. Specific feedback either way.\n\nDetails and application in the job post below. #hiring #productdesign #remotework', jobIndex: 0, type: 'job', reactions: ['like', 'support', 'like'], comments: [['alexmorgan', 'A paid work sample and a two-week process should be the norm. Well done.'], ['yukitanaka', 'Saving this for when I have a bit more experience.']] },
    { author: 'elenapetrova', days: 2, hours: 7, content: 'Quantum Forge is expanding our developer experience team. We are looking for a design systems engineer who enjoys the seam between design and infrastructure.\n\nThis role is remote across US/EU, with 4-day sprint reviews and a documentation-first culture. If you have ever maintained a component library that other engineers actually liked, we should talk. #hiring #designsystems #frontend', company: 'quantum-forge', jobIndex: 5, type: 'job', reactions: ['like', 'insightful', 'like', 'support'], comments: [['priyasharma', 'The documentation-first part is real. I have seen the internal docs.'], ['alexmorgan', 'Best team I have worked with on this problem.']] },
    { author: 'diegoalvarez', days: 4, hours: 5, content: 'Our field engineers used to reconcile turbine maintenance across three spreadsheets and a group chat. This week, the new operations dashboard replaced all of it for 60 engineers.\n\nThe win is not the dashboard. It is that a technician can now see the full maintenance history before climbing a tower.\n\nSmall software, real safety impact. #sustainability #engineering #productdesign', company: 'greengrid-energy', media: image('seed-launch.svg'), reactions: ['celebrate', 'support', 'like', 'insightful', 'celebrate'], comments: [['omarhaddad', 'Proud to have worked on the first version of this. The team shipped it in six weeks.'], ['danielokafor', 'This is the kind of impact that makes the job worth it.']] },
    { author: 'marcuschen', days: 2, hours: 12, content: 'This is the clearest articulation of the “contribution model” problem in design systems I have read. The part about building for the second owner is going to stay with me.\n\nIf you work on a shared system, read it.', repostOf: 1, reactions: ['like', 'insightful'], comments: [['alexmorgan', 'Thanks Marcus. The second-owner framing came from watching a reorg undo two years of work.']] },
    { author: 'priyasharma', days: 11, hours: 4, content: 'The most useful performance metric for our team this year: time from “user clicks” to “focus lands somewhere sensible.”\n\nIt catches slow rendering, layout shift, and focus management bugs in one number. It also maps directly to something a person can feel.\n\nWhat is the metric you wish your team had started with earlier? #frontend #performance #accessibility', reactions: ['insightful', 'like', 'support', 'insightful', 'like', 'like'], comments: [['sofiareyes', 'This is excellent. We measure task completion time, but focus landing is a better micro-signal.'], ['danielokafor', 'Stealing this for our internal admin tools.']] },
    { author: 'harperlee', days: 13, hours: 6, content: 'A small research habit that has paid off repeatedly: ask “what did you do last time you needed this?” instead of “what would you do?”\n\nPast behaviour is noisy, but it is still more reliable than a hypothetical. #uxresearch #productdesign', reactions: ['like', 'insightful', 'like', 'support'], comments: [['alexmorgan', 'The hypothetical answer is always the most reasonable version of a person.'], ['marcuschen', 'We rewrote our discovery guide around this. The interviews got much better.']] },
    { author: 'sofiareyes', days: 15, hours: 1, content: 'Built a tiny “metric contract” template for our team: what it measures, what it does not measure, who owns it, and what decision it supports.\n\nHalf the value is the “does not measure” column. It forces the conversation we usually skip. #data #analytics #productmanagement', reactions: ['like', 'insightful', 'support'], comments: [['marcuschen', 'Would love to see the template if you are open to sharing.'], ['alexmorgan', 'The ownership column is the one that saves meetings.']] },
    { author: 'alexmorgan', days: 18, hours: 2, content: 'Design interview question I have started asking: “Tell me about a decision you made that you would make differently now.”\n\nThe answer tells me more about judgment and self-awareness than any portfolio walkthrough. The best candidates have a specific story and a clear reason. #design #careergrowth #hiring', reactions: ['like', 'insightful', 'like', 'support', 'like'], comments: [['harperlee', 'This is a great filter for humility without theatre.'], ['jordanreed', 'Adding this to our interview kit.']] },
    { author: 'danielokafor', days: 20, hours: 3, content: 'A short case for boring technology, from a week of incident reviews: every novel component in the stack is also a novel failure mode.\n\nThat is not an argument against new tools. It is an argument for paying the operational cost knowingly. #engineering #systemdesign #backend', reactions: ['insightful', 'like', 'support'], comments: [['diegoalvarez', '“Novel failure mode” is the phrase I will use in the next architecture review.'], ['priyasharma', 'Boring infrastructure, interesting product. The right trade-off most of the time.']] },
  ];

  const posts = [];
  for (const pd of postsData) {
    const author = createdUsers[pd.author];
    let type = 'text';
    if (pd.poll) type = 'poll';
    else if (pd.type === 'job') type = 'job';
    else if (pd.media) type = 'image';
    const job = pd.jobIndex !== undefined ? jobs[pd.jobIndex] : null;
    const post = await Post.create({
      author: author._id,
      content: pd.content,
      type,
      media: pd.media || [],
      visibility: 'public',
      hashtags: [...new Set((pd.content.match(/#[\w]+/g) || []).map((t) => t.slice(1).toLowerCase()))],
      poll: pd.poll ? { question: pd.poll.question, options: pd.poll.options.map((t) => ({ text: t, votes: [] })), endsAt: daysAhead(3) } : undefined,
      repostOf: pd.repostOf !== undefined ? posts[pd.repostOf]._id : undefined,
      company: pd.company ? companies[pd.company]._id : undefined,
      job: job?._id,
      counts: {},
      impressions: rand(240, 2200),
      createdAt: daysAgo(pd.days, pd.hours),
    });
    await backdate(Post, post._id, daysAgo(pd.days, pd.hours));
    posts.push(post);
  }

  // poll votes
  for (let i = 0; i < postsData.length; i += 1) {
    if (!postsData[i].poll) continue;
    const voters = Object.values(createdUsers).filter((u) => u._id.toString() !== posts[i].author.toString()).slice(0, 9);
    for (let v = 0; v < voters.length; v += 1) {
      const optionIndex = v % posts[i].poll.options.length;
      posts[i].poll.options[optionIndex].votes.push(voters[v]._id);
    }
    await posts[i].save();
  }

  // reactions and comments
  const reactionTypes = ['like', 'celebrate', 'support', 'love', 'insightful', 'funny'];
  for (let i = 0; i < postsData.length; i += 1) {
    const post = posts[i];
    const pd = postsData[i];
    const reacted = [];
    const reactionList = pd.reactions || [];
    for (let r = 0; r < reactionList.length; r += 1) {
      const actor = Object.values(createdUsers)[(i * 3 + r * 2) % Object.values(createdUsers).length];
      if (String(actor._id) === String(post.author) || reacted.includes(String(actor._id))) continue;
      const type = reactionTypes.includes(reactionList[r]) ? reactionList[r] : 'like';
      await Reaction.create({ user: actor._id, targetType: 'post', target: post._id, type, createdAt: daysAgo(pd.days, Math.max(0, pd.hours - 1)) });
      reacted.push(String(actor._id));
      post.counts[type] = (post.counts[type] || 0) + 1;
    }
    if (pd.comments) {
      for (let c = 0; c < pd.comments.length; c += 1) {
        const [username, text] = pd.comments[c];
        const commenter = createdUsers[username];
        const comment = await Comment.create({ post: post._id, author: commenter._id, content: text, createdAt: daysAgo(Math.max(0, pd.days - 1), c) });
        await backdate(Comment, comment._id, daysAgo(Math.max(0, pd.days - 1), c + 1));
        post.commentCount += 1;
        // occasional nested reply
        if (c === 0 && i % 3 === 0) {
          const reply = await Comment.create({ post: post._id, author: post.author, content: 'Really appreciate this perspective — thank you for adding it.', parent: comment._id, createdAt: daysAgo(Math.max(0, pd.days - 1), 0) });
          await backdate(Comment, reply._id, daysAgo(Math.max(0, pd.days - 1), 0));
          comment.replyCount = 1;
          await comment.save();
          post.commentCount += 1;
          await Reaction.create({ user: post.author, targetType: 'comment', target: comment._id, type: 'like' });
          comment.likeCount = 1;
          await comment.save();
        }
      }
    }
    if (pd.repostOf !== undefined) {
      postsData[pd.repostOf] && (await Post.updateOne({ _id: posts[pd.repostOf]._id }, { $inc: { shareCount: 1 } }));
    }
    await post.save();
  }

  // group posts
  const guild = groups[0];
  const builders = groups[1];
  const remoteClub = groups[4];
  const groupPosts = [
    { group: guild, author: 'alexmorgan', days: 2, pinned: true, content: 'Welcome to the Design Systems Guild. Start here: share what you are maintaining, what is breaking, and one thing you wish your organisation understood about systems work.\n\nI will kick off: at Quantum Forge we maintain nine product surfaces with a three-person core team. The hardest part is not tokens. It is keeping documentation honest as the products drift. #designsystems #community' },
    { group: guild, author: 'harperlee', days: 1, content: 'Research question for the group: how do you test a design system with real users without testing the product around it?\n\nWe have been running short evaluations on isolated patterns, but the results feel thin without context. Curious what has worked for others. #uxresearch #designsystems' },
    { group: builders, author: 'priyasharma', days: 3, pinned: true, content: 'Pinned: a short list of things we have learned about React performance in the last year.\n\n1. Measure what the user feels, not what the profiler finds.\n2. Server state and client state are different problems; do not solve them with the same hook.\n3. A shared component is not automatically a good abstraction.\n4. Accessibility fixes often remove performance bugs as a side effect.\n\nWhat would you add? #frontend #react #performance' },
    { group: remoteClub, author: 'ravipatel', days: 4, content: 'A practical note on cross-border freelance contracts: agree on the currency and the payment rail before you agree on the rate.\n\nTwo identical numbers can mean very different take-home amounts after conversion, fees, and tax treatment. I now put a one-page payment appendix on every contract. #freelancing #remotework' },
    { group: remoteClub, author: 'yukitanaka', days: 1, content: 'Student question: for a first remote internship, what is the one habit that made the biggest difference for you?\n\nI start in June and want to set up well. Currently planning a written daily log and a weekly summary, but I am open to other ideas. #careergrowth #remotework' },
  ];
  for (const gp of groupPosts) {
    const group = gp.group;
    const post = await Post.create({
      author: createdUsers[gp.author]._id,
      content: gp.content,
      type: 'text',
      visibility: 'public',
      group: group._id,
      hashtags: [...new Set((gp.content.match(/#[\w]+/g) || []).map((t) => t.slice(1).toLowerCase()))],
      pinned: Boolean(gp.pinned),
      impressions: rand(60, 400),
      counts: {},
      commentCount: 0,
    });
    await backdate(Post, post._id, daysAgo(gp.days, 2));
    if (gp.pinned) await Group.updateOne({ _id: group._id }, { $addToSet: { pinnedPosts: post._id } });
    posts.push(post);
  }

  // connections
  const accepted = [
    ['alexmorgan', 'priyasharma'], ['alexmorgan', 'marcuschen'], ['alexmorgan', 'sofia reyes'], ['alexmorgan', 'danielokafor'],
    ['alexmorgan', 'harperlee'], ['alexmorgan', 'yukitanaka'], ['alexmorgan', 'ravipatel'], ['alexmorgan', 'ninaberg'], ['alexmorgan', 'jordanreed'],
    ['priyasharma', 'danielokafor'], ['priyasharma', 'yukitanaka'], ['priyasharma', 'ravipatel'], ['priyasharma', 'harperlee'], ['priyasharma', 'jordanreed'],
    ['marcuschen', 'harperlee'], ['marcuschen', 'sofia reyes'], ['marcuschen', 'elenapetrova'], ['marcuschen', 'amarasilva'],
    ['sofia reyes', 'danielokafor'], ['sofia reyes', 'ninaberg'], ['sofia reyes', 'amarasilva'],
    ['danielokafor', 'diegoalvarez'], ['danielokafor', 'omarhaddad'], ['danielokafor', 'jordanreed'],
    ['harperlee', 'ninaberg'], ['harperlee', 'elenapetrova'],
    ['yukitanaka', 'omarhaddad'], ['yukitanaka', 'priyasharma'], ['yukitanaka', 'harperlee'],
    ['omarhaddad', 'diegoalvarez'], ['omarhaddad', 'jordanreed'],
    ['ravipatel', 'ninaberg'], ['ravipatel', 'elenapetrova'],
    ['ninaberg', 'jordanreed'], ['ninaberg', 'amarasilva'],
    ['jordanreed', 'amarasilva'], ['jordanreed', 'elenapetrova'], ['jordanreed', 'diegoalvarez'],
    ['elenapetrova', 'diegoalvarez'], ['amarasilva', 'diegoalvarez'],
    ['samwhitaker', 'jordanreed'], ['samwhitaker', 'elenapetrova'],
  ];
  const norm = (name) => name.replace(/\s+/g, '');
  for (let i = 0; i < accepted.length; i += 1) {
    const a = createdUsers[norm(accepted[i][0])];
    const b = createdUsers[norm(accepted[i][1])];
    if (!a || !b) continue;
    const conn = await Connection.create({ requester: a._id, recipient: b._id, status: 'accepted', respondedAt: daysAgo(rand(5, 120)) });
    await backdate(Connection, conn._id, daysAgo(rand(5, 120)));
  }
  const pending = [
    ['ravipatel', 'alexmorgan'], ['yukitanaka', 'alexmorgan'], ['omarhaddad', 'alexmorgan'], ['ninaberg', 'priyasharma'], ['samwhitaker', 'alexmorgan'],
    ['diegoalvarez', 'yukitanaka'], ['amarasilva', 'danielokafor'], ['harperlee', 'jordanreed'],
  ];
  for (const [a, b] of pending) {
    if (!createdUsers[a] || !createdUsers[b]) continue;
    const conn = await Connection.create({ requester: createdUsers[a]._id, recipient: createdUsers[b]._id, status: 'pending', message: a === 'ravipatel' ? 'Hi Alex — loved the Flux write-up. Would be great to connect.' : '' });
    await backdate(Connection, conn._id, daysAgo(rand(1, 8)));
  }
  const sent = [['alexmorgan', 'elenapetrova'], ['alexmorgan', 'amarasilva'], ['marcuschen', 'ninaberg']];
  for (const [a, b] of sent) {
    const conn = await Connection.create({ requester: createdUsers[a]._id, recipient: createdUsers[b]._id, status: 'pending', message: 'Would value staying in touch.' });
    await backdate(Connection, conn._id, daysAgo(rand(1, 6)));
  }

  // follows
  const followPairs = [
    ['alexmorgan', 'priyasharma'], ['alexmorgan', 'harperlee'], ['alexmorgan', 'jordanreed'], ['alexmorgan', 'marcuschen'],
    ['priyasharma', 'alexmorgan'], ['priyasharma', 'danielokafor'], ['priyasharma', 'harperlee'],
    ['marcuschen', 'alexmorgan'], ['marcuschen', 'sofia reyes'], ['sofia reyes', 'danielokafor'], ['sofia reyes', 'alexmorgan'],
    ['danielokafor', 'priyasharma'], ['danielokafor', 'alexmorgan'], ['harperlee', 'alexmorgan'], ['harperlee', 'ninaberg'],
    ['yukitanaka', 'alexmorgan'], ['yukitanaka', 'priyasharma'], ['omarhaddad', 'danielokafor'], ['omarhaddad', 'alexmorgan'],
    ['ravipatel', 'alexmorgan'], ['ravipatel', 'priyasharma'], ['ninaberg', 'alexmorgan'], ['ninaberg', 'harperlee'],
    ['jordanreed', 'alexmorgan'], ['jordanreed', 'priyasharma'], ['elenapetrova', 'alexmorgan'], ['diegoalvarez', 'danielokafor'],
    ['samwhitaker', 'alexmorgan'],
  ];
  for (const [a, b] of followPairs) {
    if (!createdUsers[norm(a)] || !createdUsers[norm(b)]) continue;
    const f = await Follow.create({ follower: createdUsers[norm(a)]._id, following: createdUsers[norm(b)]._id });
    await backdate(Follow, f._id, daysAgo(rand(2, 90)));
  }

  // skill endorsements
  for (const username of ['alexmorgan', 'priyasharma', 'danielokafor']) {
    const u = createdUsers[username];
    const endorsers = Object.values(createdUsers).filter((x) => String(x._id) !== String(u._id)).slice(0, 4);
    u.skills.forEach((s, idx) => {
      s.endorsements = endorsers.slice(0, (idx % 4) + 1).map((e) => e._id);
    });
    await u.save();
  }

  // conversations
  const convSpecs = [
    { people: ['alexmorgan', 'priyasharma'], messages: [
      ['priyasharma', 'Hey Alex — did you see the new focus-ring token landed in Flux?', 2, 3],
      ['alexmorgan', 'Yes! Tested it on the settings flow this morning. Much better in high contrast mode.', 2, 2],
      ['priyasharma', 'Great. I added a regression test for tab order too. Want me to open a PR for the docs page?', 2, 1],
      ['alexmorgan', 'Please do. I will review it today.', 1, 5],
      ['priyasharma', 'Also — are you free for a quick call about the Berlin design meetup next month?', 0, 2],
    ] },
    { people: ['alexmorgan', 'jordanreed'], messages: [
      ['jordanreed', 'Hi Alex, I am hiring a Product Designer at Northwind Labs. Your design systems work looks very relevant.', 3, 4],
      ['alexmorgan', 'Thanks Jordan. I am happy where I am right now, but I would love to hear more about the team.', 3, 2],
      ['jordanreed', 'Of course. No pressure — coffee chat next week?', 2, 6],
      ['alexmorgan', 'Works for me. Tuesday afternoon?', 2, 3],
    ] },
    { people: ['alexmorgan', 'marcuschen'], messages: [
      ['marcuschen', 'Read the Flux post. The governance section is exactly what we are wrestling with at Vertex.', 1, 5],
      ['alexmorgan', 'Thanks Marcus. Happy to share the contribution model template if useful.', 1, 3],
      ['marcuschen', 'That would be great. Sending a calendar invite?', 0, 6],
    ] },
  ];
  const conversations = [];
  for (const spec of convSpecs) {
    const participants = spec.people.map((u) => createdUsers[u]._id);
    const conv = await Conversation.create({ participants, createdBy: participants[0] });
    let last = null;
    for (const [sender, text, d, h] of spec.messages) {
      const m = await Message.create({ conversation: conv._id, sender: createdUsers[sender]._id, content: text, readBy: [createdUsers[sender]._id] });
      await backdate(Message, m._id, daysAgo(d, h));
      last = { sender: createdUsers[sender]._id, text, at: daysAgo(d, h) };
    }
    conv.lastMessage = last;
    // mark all read for both except the latest message for alex conversations
    conv.unread = new Map();
    conv.unread.set(String(participants[0]), spec.people[0] === 'alexmorgan' ? 1 : 0);
    conv.unread.set(String(participants[1]), 0);
    await conv.save();
    conversations.push(conv);
  }
  // group conversation
  const groupConv = await Conversation.create({
    participants: ['alexmorgan', 'priyasharma', 'harperlee', 'ninaberg'].map((u) => createdUsers[u]._id),
    isGroup: true,
    name: 'Design Systems Guild — organisers',
    image: '/uploads/covers/seed-group-1.svg',
    admins: [createdUsers.alexmorgan._id],
    createdBy: createdUsers.alexmorgan._id,
  });
  const groupMsgs = [
    ['harperlee', 'Shared the research synthesis from last week in the group files.', 2, 4],
    ['ninaberg', 'The quote about “finding it while trying to leave” is going straight into the talk.', 2, 2],
    ['priyasharma', 'Ha. It is painfully accurate.', 1, 6],
    ['alexmorgan', 'Agenda draft for Thursday is up. Main topic: contribution review SLA.', 0, 4],
  ];
  let glast = null;
  for (const [sender, text, d, h] of groupMsgs) {
    const m = await Message.create({ conversation: groupConv._id, sender: createdUsers[sender]._id, content: text, readBy: [createdUsers[sender]._id] });
    await backdate(Message, m._id, daysAgo(d, h));
    glast = { sender: createdUsers[sender]._id, text, at: daysAgo(d, h) };
  }
  groupConv.lastMessage = glast;
  groupConv.unread = new Map();
  groupConv.unread.set(String(createdUsers.alexmorgan._id), 0);
  groupConv.unread.set(String(createdUsers.priyasharma._id), 2);
  groupConv.unread.set(String(createdUsers.harperlee._id), 1);
  groupConv.unread.set(String(createdUsers.ninaberg._id), 1);
  await groupConv.save();
  conversations.push(groupConv);

  // notifications for Alex
  const notifSpecs = [
    { actor: 'priyasharma', type: 'connection_accepted', text: 'Priya Sharma accepted your connection request', days: 20, read: true, link: '/profile/priyasharma' },
    { actor: 'marcuschen', type: 'reaction', text: 'Marcus Chen reacted to your post', days: 3, read: false, link: '/post/' + posts[1]._id },
    { actor: 'harperlee', type: 'comment', text: 'Harper Lee commented on your post', days: 2, read: false, link: '/post/' + posts[1]._id },
    { actor: 'jordanreed', type: 'job', text: 'A new Product Designer role at Northwind Labs matches your interests', days: 1, read: false, link: '/jobs/' + jobs[0]._id },
    { actor: 'ravipatel', type: 'connection_request', text: 'Ravi Patel sent you a connection request', days: 1, read: false, link: '/network' },
    { actor: 'harperlee', type: 'event', text: 'Harper Lee invited you to Frontend Performance Clinic', days: 4, read: true, link: '/events' },
    { actor: 'ninaberg', type: 'new_follower', text: 'Nina Berg started following you', days: 6, read: true, link: '/profile/ninaberg' },
    { actor: 'priyasharma', type: 'message', text: 'Priya Sharma: are you free for a quick call about the Berlin design meetup?', days: 0, read: false, link: '/messaging' },
    { actor: 'yukitanaka', type: 'mention', text: 'Yuki Tanaka mentioned you in a post', days: 5, read: true, link: '/post/' + posts[4]._id },
  ];
  for (const n of notifSpecs) {
    const doc = await Notification.create({ recipient: createdUsers.alexmorgan._id, actor: createdUsers[n.actor]._id, type: n.type, text: n.text, link: n.link, read: n.read, entityType: 'user' });
    await backdate(Notification, doc._id, daysAgo(n.days));
  }
  for (const other of ['priyasharma', 'marcuschen', 'danielokafor']) {
    const n = await Notification.create({ recipient: createdUsers[other]._id, actor: createdUsers.alexmorgan._id, type: 'reaction', text: 'Alex Morgan reacted to your post', link: '/post/' + posts[0]._id, read: true });
    await backdate(Notification, n._id, daysAgo(1));
  }

  // applications
  const appSpecs = [
    { job: 10, applicant: 'alexmorgan', status: 'Interview', days: 9, cover: 'I have spent the last three years building multi-brand design systems and would love to bring that experience to Lumen.' },
    { job: 0, applicant: 'alexmorgan', status: 'Under Review', days: 5, cover: 'The product design role at Northwind is closely aligned with the systems and research work I have been doing.' },
    { job: 6, applicant: 'sofiareyes', status: 'Shortlisted', days: 7, cover: 'I have run experimentation programmes in fintech and would be excited to apply that rigour to clinical collaboration.' },
    { job: 3, applicant: 'priyasharma', status: 'Interview', days: 4, cover: 'Accessibility and performance are the core of my frontend work. I would love to go deeper on the design systems layer at Quantum Forge.' },
    { job: 11, applicant: 'omarhaddad', status: 'Applied', days: 2, cover: 'I am early in my career but have shipped internal tools used by 60 field engineers. I would love to learn from the GreenGrid team.' },
    { job: 7, applicant: 'marcuschen', status: 'Rejected', days: 12, cover: 'Excited about the clinical tools role and would bring direct experience from Vertex Health.' },
    { job: 9, applicant: 'harperlee', status: 'Under Review', days: 6, cover: 'Mixed-methods research with a focus on design-led studios.' },
    { job: 1, applicant: 'ravipatel', status: 'Applied', days: 3, cover: 'I have built and maintained Node services for several early-stage teams and enjoy the operational side.' },
    { job: 4, applicant: 'danielokafor', status: 'Shortlisted', days: 5, cover: 'I have run production Kubernetes workloads and would bring a reliability-first mindset.' },
    { job: 12, applicant: 'diegoalvarez', status: 'Applied', days: 8, cover: 'Engineering leadership across platform and field systems.' },
  ];
  const apps = [];
  for (const a of appSpecs) {
    const job = jobs[a.job];
    const app = await JobApplication.create({
      job: job._id,
      applicant: createdUsers[a.applicant]._id,
      resumeUrl: '/uploads/resumes/alex-morgan-resume.pdf',
      resumeName: `${createdUsers[a.applicant].name.replace(' ', '-').toLowerCase()}-resume.pdf`,
      coverLetter: a.cover,
      status: a.status,
      history: [{ status: 'Applied', at: daysAgo(a.days) }, ...(a.status !== 'Applied' ? [{ status: a.status, at: daysAgo(Math.max(0, a.days - 2)) }] : [])],
    });
    await backdate(JobApplication, app._id, daysAgo(a.days));
    await Job.updateOne({ _id: job._id }, { $inc: { applicantCount: 1 } });
    apps.push(app);
  }

  // saved items and collections
  const colInspo = await Collection.create({ user: createdUsers.alexmorgan._id, name: 'Design inspiration' });
  const colRoles = await Collection.create({ user: createdUsers.alexmorgan._id, name: 'Roles to revisit' });
  const savedSpecs = [
    ['post', posts[3]._id, null], ['post', posts[5]._id, colInspo._id], ['post', posts[13]._id, null],
    ['job', jobs[10]._id, colRoles._id], ['job', jobs[3]._id, colRoles._id],
    ['article', articles[0]._id, colInspo._id], ['article', articles[1]._id, null],
    ['event', events[0]._id, null],
  ];
  for (const [type, item, collection] of savedSpecs) {
    await SavedItem.create({ user: createdUsers.alexmorgan._id, itemType: type, item, itemTypeModel: { post: 'Post', article: 'Article', job: 'Job', event: 'Event' }[type], collection: collection || undefined });
  }
  createdUsers.alexmorgan.savedPostsCount = 3;
  await createdUsers.alexmorgan.save();

  // subscriptions
  await Subscription.create({ user: createdUsers.priyasharma._id, plan: 'premium', status: 'active', provider: 'sandbox', amount: 29.99, startedAt: daysAgo(40), renewsAt: daysAhead(20), history: [{ plan: 'premium', amount: 29.99, status: 'active', at: daysAgo(40), note: 'Sandbox activation — no real payment was charged' }] });
  await Subscription.create({ user: createdUsers.marcuschen._id, plan: 'premium', status: 'active', provider: 'sandbox', amount: 29.99, startedAt: daysAgo(15), renewsAt: daysAhead(15), history: [{ plan: 'premium', amount: 29.99, status: 'active', at: daysAgo(15), note: 'Sandbox activation — no real payment was charged' }] });

  // reports
  await Report.create({ reporter: createdUsers.yukitanaka._id, targetType: 'post', targetId: posts[8]._id, reason: 'Spam or misleading', details: 'The post contains an unsolicited promotional link.', status: 'pending' });
  await Report.create({ reporter: createdUsers.ninaberg._id, targetType: 'user', targetId: createdUsers.ravipatel._id, reason: 'Impersonation', details: 'Profile photo looks familiar from another platform.', status: 'pending' });
  await Report.create({ reporter: createdUsers.harperlee._id, targetType: 'comment', targetId: (await Comment.findOne({ post: posts[0]._id }))._id, reason: 'Harassment', status: 'reviewed', reviewedBy: createdUsers.samwhitaker._id, resolutionNote: 'Reviewed, no action required.' });

  // profile views (real analytics data)
  const viewerPool = Object.values(createdUsers);
  for (const target of ['alexmorgan', 'priyasharma', 'marcuschen', 'danielokafor']) {
    const count = target === 'alexmorgan' ? 86 : 40;
    for (let i = 0; i < count; i += 1) {
      const viewer = pick(viewerPool.filter((v) => String(v._id) !== String(createdUsers[target]._id)));
      const doc = await ProfileView.create({ profile: createdUsers[target]._id, viewer: viewer._id, source: pick(['feed', 'search', 'direct', 'post']) });
      await backdate(ProfileView, doc._id, daysAgo(rand(0, 30), rand(0, 23)));
    }
    const total = await ProfileView.countDocuments({ profile: createdUsers[target]._id });
    await User.updateOne({ _id: createdUsers[target]._id }, { $set: { 'stats.profileViews': total } });
  }

  // admin logs
  for (const [action, targetType, days] of [
    ['user.suspended', 'user', 6],
    ['report.remove_content', 'post', 4],
    ['company.updated', 'company', 2],
    ['user.role.admin', 'user', 30],
  ]) {
    const doc = await AdminLog.create({ admin: createdUsers.samwhitaker._id, action, targetType, targetId: createdUsers.omarhaddad._id, meta: { seed: true } });
    await backdate(AdminLog, doc._id, daysAgo(days));
  }

  // refresh counts
  for (const u of Object.values(createdUsers)) {
    await refreshCounts(u._id);
    const impressions = await Post.aggregate([{ $match: { author: u._id } }, { $group: { _id: null, total: { $sum: '$impressions' } } }]);
    await User.updateOne({ _id: u._id }, { $set: { 'stats.postImpressions': impressions[0]?.total || 0 } });
  }

  // ensure sample resumes exist as real PDF files
  writeSimplePdf(
    path.join(uploads, 'resumes', 'alex-morgan-resume.pdf'),
    'Alex Morgan',
    'Senior Product Designer - Design Systems - Lisbon, Portugal',
    [
      'EXPERIENCE',
      'Quantum Forge - Senior Product Designer, Design Systems (2022 - Present)',
      'Maintained a component library used by nine product surfaces; led documentation and office hours.',
      'Northwind Labs - Product Designer (2019 - 2022)',
      'Designed logistics dashboards and contributed to the internal design system.',
      '',
      'SKILLS',
      'Design systems, Accessibility, Product design, Figma, Storybook, Research synthesis',
      '',
      'EDUCATION',
      'MA Interaction Design - Umea Institute of Design (2019)',
      '',
      'This resume file was generated for the LINKUP demo environment.',
    ],
  );
  writeSimplePdf(
    path.join(uploads, 'resumes', 'demo-resume.pdf'),
    'LINKUP Demo Resume',
    'Sample resume used by seeded job applications',
    ['This is a demonstration document generated by the LINKUP seed script.', 'It is a valid PDF and safe to open.'],
  );

  const counts = await Promise.all([
    User.countDocuments(), Company.countDocuments(), Job.countDocuments(), Post.countDocuments(), Comment.countDocuments(),
    Reaction.countDocuments(), Connection.countDocuments(), Follow.countDocuments(), Conversation.countDocuments(), Message.countDocuments(),
    Notification.countDocuments(), Group.countDocuments(), Event.countDocuments(), Article.countDocuments(), JobApplication.countDocuments(),
    SavedItem.countDocuments(), ProfileView.countDocuments(),
  ]);
  console.log('\n[seed] complete');
  console.log(`[seed] users=${counts[0]} companies=${counts[1]} jobs=${counts[2]} posts=${counts[3]} comments=${counts[4]} reactions=${counts[5]}`);
  console.log(`[seed] connections=${counts[6]} follows=${counts[7]} conversations=${counts[8]} messages=${counts[9]} notifications=${counts[10]}`);
  console.log(`[seed] groups=${counts[11]} events=${counts[12]} articles=${counts[13]} applications=${counts[14]} saved=${counts[15]} profileViews=${counts[16]}`);
  console.log('\nDemo accounts (password: Password123!):');
  console.log('  user          alex.morgan@linkup.dev');
  console.log('  recruiter     jordan.reed@linkup.dev');
  console.log('  company admin elena.petrova@linkup.dev');
  console.log('  platform admin admin@linkup.dev\n');

  await disconnectDB();
};

seed().catch(async (err) => {
  console.error('[seed] failed', err);
  await disconnectDB();
  process.exit(1);
});
