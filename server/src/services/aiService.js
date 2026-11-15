import { env, aiEnabled } from '../config/env.js';

const roleSkills = {
  frontend: ['React', 'TypeScript', 'Tailwind CSS', 'Accessibility', 'Performance optimization', 'Testing'],
  backend: ['Node.js', 'API design', 'MongoDB', 'System design', 'Caching', 'Security'],
  data: ['SQL', 'Python', 'Data visualization', 'Statistics', 'ETL', 'Experimentation'],
  design: ['Figma', 'Design systems', 'User research', 'Prototyping', 'Interaction design'],
  product: ['Roadmapping', 'User stories', 'Analytics', 'Stakeholder management', 'Prioritization'],
  marketing: ['Content strategy', 'SEO', 'Campaign analytics', 'Brand positioning', 'Lifecycle marketing'],
  default: ['Communication', 'Project management', 'Problem solving', 'Collaboration', 'Adaptability'],
};

const detectRole = (text = '') => {
  const t = text.toLowerCase();
  if (/(frontend|react|ui engineer)/.test(t)) return 'frontend';
  if (/(backend|api|node|server)/.test(t)) return 'backend';
  if (/(data|analyst|scientist)/.test(t)) return 'data';
  if (/(design|ux|ui designer|figma)/.test(t)) return 'design';
  if (/(product manager|product owner)/.test(t)) return 'product';
  if (/(marketing|content|seo)/.test(t)) return 'marketing';
  return 'default';
};

const local = (task, input, user) => {
  const role = detectRole(`${input} ${user?.headline || ''}`);
  const skills = roleSkills[role];
  const name = user?.name?.split(' ')[0] || 'there';
  const templates = {
    headline: `Here are three headline options based on what you shared:\n\n1. ${input || 'Product-minded'} professional building measurable business impact\n2. ${input || 'Frontend Engineer'} | React, TypeScript, and accessible design systems\n3. ${input || 'Data Analyst'} turning complex data into decisions\n\nTip: lead with the role, add one proof point (scale, outcomes), then the domain. Keep it under 220 characters.`,
    about: `Draft about section:\n\n${name} is a ${input || 'professional'} who cares about turning ambiguity into clear, shippable outcomes. Over the last few years, the focus has been on ${skills.slice(0, 3).join(', ')} — pairing hands-on craft with close collaboration across teams.\n\nWhat I enjoy most: understanding the user problem first, then building the smallest reliable solution that moves the metric. Currently exploring roles where product thinking and execution quality both matter.\n\nEdit the specifics to reflect your real experience.`,
    post: `Three possible angles for your post:\n\n1. Lesson learned — “The best ${skills[0]} decision I made this year had nothing to do with tooling…”\n2. Before/after — share one concrete result and the two steps that made it possible.\n3. Contrarian take — challenge a common assumption in ${role === 'default' ? 'your field' : role} and invite discussion.\n\nDraft:\n“A small change that made a big difference: [what you changed]. The result: [metric or outcome]. Why it worked: [one insight]. What would you try first?”`,
    connection_note: `Hi [Name] — I came across your work in ${input || 'product engineering'} and liked your perspective on [specific topic]. I’m exploring similar problems and would value staying connected.`,
    resume: `Stronger resume bullets:\n\n• Led ${input || 'a key initiative'} for [scope], improving [metric] by [X]% by [specific action].\n• Partnered with [stakeholders] to ship [outcome] on time, cutting [cost/time] by [X].\n• Built [system/process] adopted by [number] users/teams, reducing [pain point] by [X]%.\n\nUse numbers wherever they are real and verifiable — avoid invented metrics.`,
    skills: `Skills worth highlighting for this direction:\n\n${skills.map((s) => `• ${s}`).join('\n')}\n\nAdd 3–5 of these only if you can back them with a concrete example.`,
    career: `Possible next steps from here:\n\n1. Deepen the craft: senior ${role === 'default' ? 'specialist' : role} track with larger ownership.\n2. Broaden scope: lead cross-functional initiatives and mentor others.\n3. Adjacent move: product-adjacent roles that reuse your ${skills[0]} strength.\n\nCompare each against the work you enjoy doing weekly, not just the title.`,
    interview: `Practice questions for a ${input || 'mid-senior'} role:\n\n1. Walk me through a project where you owned the outcome end to end.\n2. Tell me about a decision you reversed. What did you learn?\n3. How do you prioritize when three stakeholders disagree?\n4. Describe a time you improved quality without slowing delivery.\n5. What is the hardest technical trade-off you have made recently?\n6. How do you measure success for your work?\n7. Tell me about feedback that changed how you work.\n8. What do you want to learn in the next 12 months?\n\nUse the STAR structure and keep answers under two minutes.`,
  };
  return `[Local suggestions — AI provider not configured]\n\n${templates[task] || templates.about}`;
};

const promptFor = (task, input, user) => {
  const context = `User: ${user?.name || 'Member'}, headline: ${user?.headline || 'not set'}, location: ${user?.location || 'not set'}, skills: ${(user?.skills || []).map((s) => s.name).join(', ') || 'none'}.`;
  return `You are LINKUP's professional writing assistant. ${context}\nTask: ${task}. Input: ${input}\nWrite practical, specific, honest content. Do not invent metrics or credentials. Keep formatting simple text.`;
};

export const assist = async (task, input, user) => {
  if (!aiEnabled) return { provider: 'local', result: local(task, input, user) };
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiKey}` },
      body: JSON.stringify({
        model: env.openaiModel,
        messages: [
          { role: 'system', content: 'You are a professional career writing assistant. Be concise and accurate. Never fabricate verifiable facts.' },
          { role: 'user', content: promptFor(task, input, user) },
        ],
        temperature: 0.7,
        max_tokens: 600,
      }),
    });
    if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
    const data = await response.json();
    return { provider: 'openai', result: data.choices?.[0]?.message?.content || 'No suggestion returned.' };
  } catch (err) {
    console.error('[ai] fallback:', err.message);
    return { provider: 'local', result: local(task, input, user), warning: 'AI provider unavailable; showing local suggestions.' };
  }
};
