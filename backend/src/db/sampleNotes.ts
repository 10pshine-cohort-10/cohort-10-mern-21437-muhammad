import type { NoteInput } from '../types/domain';

export type SampleNote = Omit<NoteInput, 'contentText'>;

const list = (items: string[], mark = ''): string => `<ul>${items.map((item) => `<li>${mark}${item}</li>`).join('')}</ul>`;
const todo = (items: string[]): string => list(items, '☐ ');

/** Starter notes for job search, study and exams. Used by `npm run seed`. */
export const sampleNotes: SampleNote[] = [
  {
    title: 'Interview day checklist',
    isPinned: true,
    tags: ['interview', 'checklist'],
    content: `<h2>The night before</h2>${todo([
      'Re-read the job description and company website',
      'Print two copies of my resume and a notebook page of questions',
      'Lay out clothes, charge laptop and phone',
      'Test the video link, camera and microphone (online interviews)',
      'Sleep before 11 pm',
    ])}<h2>On the day</h2>${todo([
      'Leave early or join the call 10 minutes before',
      'Water, pen, ID and the interviewer names on hand',
      'Silence notifications',
      'Smile, slow down, ask for a moment to think before answering',
    ])}<h2>Right after</h2>${todo(['Write down every question I was asked', 'Send a thank-you email within 24 hours'])}`,
  },
  {
    title: 'Interview preparation plan (7 days)',
    isPinned: false,
    tags: ['interview', 'plan'],
    content: `<ol><li><strong>Day 1:</strong> research the company, product and team</li><li><strong>Day 2:</strong> match resume points to the job description</li><li><strong>Day 3:</strong> JavaScript and React fundamentals</li><li><strong>Day 4:</strong> Node, Express, REST and MySQL</li><li><strong>Day 5:</strong> practise 3 coding problems out loud</li><li><strong>Day 6:</strong> mock interview with a friend</li><li><strong>Day 7:</strong> light revision, rest, checklist</li></ol>`,
  },
  {
    title: 'Behavioural questions (STAR method)',
    isPinned: false,
    tags: ['interview', 'behavioural'],
    content: `<p>Answer with <strong>S</strong>ituation, <strong>T</strong>ask, <strong>A</strong>ction, <strong>R</strong>esult. Keep each answer under two minutes.</p>${list([
      'Tell me about yourself (present, past, future in 60 seconds)',
      'A time you disagreed with a teammate',
      'A project you are proud of and why',
      'A mistake you made and what changed afterwards',
      'How do you handle a tight deadline?',
      'Why this company and why this role?',
    ])}<blockquote>Prepare two real stories that can answer most of these.</blockquote>`,
  },
  {
    title: 'MERN technical topics to revise',
    isPinned: false,
    tags: ['interview', 'technical'],
    content: `<h2>JavaScript</h2>${todo(['Closures, scope and hoisting', 'Promises, async/await and the event loop', 'this, call/apply/bind', 'Array methods: map, filter, reduce'])}<h2>React</h2>${todo(['Hooks: useState, useEffect, useMemo, useCallback', 'Controlled inputs and forms', 'Keys, re-renders and context'])}<h2>Node and Express</h2>${todo(['Middleware and error handling', 'JWT authentication flow', 'Input validation and rate limiting'])}<h2>Database</h2>${todo(['Joins, indexes and foreign keys', 'Transactions and why they matter', 'SQL injection and parameterised queries'])}`,
  },
  {
    title: 'Questions to ask the interviewer',
    isPinned: false,
    tags: ['interview'],
    content: list([
      'What does success look like in the first 90 days?',
      'How is the team structured and how do you review code?',
      'What is the biggest challenge the team faces right now?',
      'How do you support learning and growth?',
      'What are the next steps and timeline?',
    ]),
  },
  {
    title: 'Job application tracker',
    isPinned: false,
    tags: ['job search', 'tracker'],
    content: `<p>Apply to 5 roles a day. Update this list every evening.</p>${list([
      '<strong>Company A</strong> – Junior MERN Developer – applied Mon, follow up Fri',
      '<strong>Company B</strong> – Frontend Intern – interview Wed 3 pm',
      '<strong>Company C</strong> – Full-Stack Developer – waiting for reply',
      '<strong>Company D</strong> – Backend Developer – rejected, ask for feedback',
    ])}`,
  },
  {
    title: 'Resume and portfolio checklist',
    isPinned: false,
    tags: ['job search', 'checklist'],
    content: todo([
      'One page, same font, no spelling mistakes',
      'Each project has a result: what it does and the tech used',
      'GitHub pinned repos have a clear README',
      'Live demo links work',
      'LinkedIn headline and photo updated',
      'Contact email looks professional',
      'Tailor the top three bullet points for every application',
    ]),
  },
  {
    title: 'Exam day checklist',
    isPinned: true,
    tags: ['exam', 'checklist'],
    content: `<h2>Before leaving</h2>${todo(['Admit card / student ID', 'Two pens, pencil, eraser, calculator (if allowed)', 'Water bottle and a light snack', 'Know the room number and route'])}<h2>In the exam</h2>${todo(['Read all instructions and the whole paper first', 'Start with the questions I know best', 'Watch the clock: marks per minute', 'Leave 10 minutes to check answers'])}`,
  },
  {
    title: 'Weekly study plan',
    isPinned: false,
    tags: ['study', 'plan'],
    content: `<ul><li><strong>Mon, Wed:</strong> new topic, 2 × 50 minute sessions</li><li><strong>Tue, Thu:</strong> practice problems and past papers</li><li><strong>Fri:</strong> revise the week, make flash cards</li><li><strong>Sat:</strong> one timed mock test</li><li><strong>Sun:</strong> rest, plan next week</li></ul><blockquote>50 minutes of focus, 10 minutes of break. Phone in another room.</blockquote>`,
  },
  {
    title: 'Exam revision checklist',
    isPinned: false,
    tags: ['exam', 'study'],
    content: todo([
      'List every topic from the syllabus',
      'Mark each topic: strong, okay or weak',
      'Spend most time on the weak ones',
      'Solve the last 3 years of past papers',
      'Summarise each chapter on one page',
      'Teach one hard topic to someone else',
      'Sleep properly the last two nights',
    ]),
  },
];
