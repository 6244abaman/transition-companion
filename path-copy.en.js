/* path-copy.en.js — "My Path" content in English. Mirrors path-copy.he.js exactly
 * (same keys, ids, weeks, links and tools — the Hebrew file is the source of truth);
 * path-ui.js uses this one when the app is in English. UMD so Node tests can require it. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TCPathCopyEn = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';

  var HACHVANA = 'https://www.hachvana.mod.gov.il';
  var NITE = 'https://nite.org.il';
  var BTL = 'https://www.btl.gov.il';
  var GOV = 'https://www.gov.il';

  var ui = {
    navTitle: 'My Path',
    emptyTitle: 'Where do you want to get to?',
    emptyLead: 'Pick a goal and answer a few short questions. I\'ll build you a real path — step by step, with realistic timings and tools that open with a tap.',
    emptyCta: 'Start with the first goal',
    addCta: 'New goal',
    manyNote: 'You can run several goals side by side — each with its own path.',
    recommended: 'Recommended for you',
    fromSignup: 'From what you picked at sign-up, I\'ve pre-selected some goals — you can change them.',
    pickTitle: 'What are your goals?',
    pickLead: 'Pick as many as you like — we\'ll build a path for each.',
    pickContinue: 'Continue',
    multiTitle: 'A few things, and we\'re off',
    multiLead: 'The same preferences apply to every path you picked. You can fine-tune each one later.',
    multiBuild: 'Build the paths',
    helpTitle: 'Not sure? The site will help you choose',
    helpLead: 'These tools help you focus — then we\'ll come back and build the path.',
    connectedTitle: 'Linked to your profile',
    depositEst: 'Estimated deposit to use',
    grantEst: 'Estimated discharge grant',
    seeDeposit: 'Deposit planner',
    seeRights: 'Everything I may get',
    back: 'Back',
    next: 'Next',
    build: 'Build my path',
    // questionnaire
    situationTitle: 'Tell me a little about your situation, and I\'ll fit the path exactly to you',
    outcomeLabel: 'What will it look like when you get there? (one sentence, optional)',
    outcomePlaceholder: 'For example: "Starting a degree, calm about money".',
    obstacleLabel: 'What is most likely to hold you up? (pick one)',
    paceLabel: 'How fast do you want to go?',
    // suggestion screen
    suggestTitle: 'Here\'s my suggestion',
    suggestLead: 'From what you told me, a sensible path looks like this:',
    aboutTime: 'about',
    months: 'months',
    month: 'month',
    weeks: 'weeks',
    targetApprox: 'Estimated target',
    stepsCount: 'steps',
    retune: 'You can adjust the pace — and the timings will update.',
    haveDeadline: 'I have an exact target date',
    deadlineLabel: 'Your target date',
    buildNow: 'Great, build the path',
    // roadmap
    nextAction: 'Your next step',
    openNext: 'Open the path',
    seeFullPath: 'The whole path',
    stepOf: 'Step {n} of {t}',
    planLine: 'When it gets hard:',
    done: 'Done',
    markDone: 'Mark as done',
    undo: 'Undo',
    allToCal: 'Whole path to my calendar',
    toCal: 'To calendar',
    official: 'Official information',
    openTool: 'Open',
    calNote: 'This opens a calendar file you can add to Google Calendar or your iPhone calendar, with a reminder a week before each step.',
    editTarget: 'Change pace / target',
    deletePath: 'Delete',
    deleteConfirm: 'Delete this path? It can\'t be restored.',
    savedLocal: 'Saved only on your device.',
    warnTight: 'The date you picked is tight for a path like this — I compressed the steps, but consider starting earlier.',
    created: 'Your path is ready ✓',
    tooLate: 'That date has already passed. Pick a future date.',
    overviewNext: 'Most urgent right now',
    allDone: 'You reached the goal',
    late: 'Overdue',
    behind: 'Fell a bit behind? No problem. You can re-plan the dates from today.',
    catchUp: 'Update me to today',
    momentum: 'You\'ve completed {d} of {t} steps on your journey',
    momentumDone: 'You finished every step. Well done',
    // integrated journey
    combinedCta: 'My combined journey',
    combinedTitle: 'Your combined journey',
    combinedLead: 'I\'ve woven all your goals into one smart sequence, by what works best after discharge.',
    combinedWhy: 'Why in this order',
    insDegTrip: 'I\'ve put the psychometric exam before the big trip, so you come back relaxed and still make it to register for your degree. The academic year starts in October.',
    insMoneyFirst: 'First sort out money and work, so you set off with a clear head and a ready budget.',
    insSequence: 'The order follows the familiar post-army life path: first sort the basics, then the big goals.',
    // small lines in the screens
    datesUpdated: 'Dates updated ✓',
    calAdded: 'Added to your calendar ✓',
    calFailed: 'Can\'t export a calendar in this browser.',
    youAreHere: 'You are here',
    start: 'Start',
    wellDone: 'well done on the way',
    goalsActive1: ' active goal',
    goalsActiveN: ' active goals',
    combinedSub: 'One smart sequence for all your goals',
    moneySub: 'Grant and deposit — how to split them well',
    pathsReady: ' paths ready ✓',
    pacePrefix: 'Pace: ',
    goalWordMap: { degree: 'studies', business: 'business', marriage: 'marriage' }
  };

  var types = [
    {id: 'degree',   icon: 'cap',       category: 'education', label: 'Degree / studies', desc: 'From the right field to the first day of studies.', goalWord: 'Start of studies'},
    {id: 'job',      icon: 'briefcase', category: 'work',      label: 'Finding a job',    desc: 'CV, training, job search and preferred work.', goalWord: 'Starting work'},
    {id: 'travel',   icon: 'bus',       category: 'life',      label: 'A big trip abroad', desc: 'Savings, passport, visas and tickets.', goalWord: 'Setting off'},
    {id: 'business', icon: 'award',     category: 'business',  label: 'My own business', desc: 'Idea, plan, funding and opening.', goalWord: 'Opening the business'},
    {id: 'marriage', icon: 'heart',     category: 'life',      label: 'Wedding',          desc: 'Planning, budget, deposit and suppliers.', goalWord: 'The wedding'},
    {id: 'money',    icon: 'wallet',    category: 'life',      label: 'Getting money in order', desc: 'Budget, rights, debts and savings.', goalWord: 'A stable budget'},
    {id: 'license',  icon: 'map',       category: 'life',      label: 'Driving licence',   desc: 'Green form, theory, lessons and deposit funding.', goalWord: 'The licence'},
    {id: 'home',     icon: 'house',     category: 'life',      label: 'A place of my own', desc: 'What you can afford, searching, the lease and your rights.', goalWord: 'Moving in'},
    {id: 'rest',     icon: 'footsteps', category: 'life',      label: 'Rest and reset',    desc: 'Time to reset — without missing important dates.', goalWord: 'Back in motion'}
  ];

  var obstacles = [
    {id: 'time',  label: 'Time — it\'s hard to find time',     ifThen: 'If there\'s no time left this week, then I\'ll block a fixed hour in my calendar for the next step.'},
    {id: 'money', label: 'Money — the budget is tight',        ifThen: 'If the budget gets stuck, then I\'ll check funding from the deposit, a scholarship or a right I haven\'t used yet.'},
    {id: 'know',  label: 'I don\'t know where to start',       ifThen: 'If I\'m stuck, then I\'ll open the next step and do only that — nothing more.'},
    {id: 'motiv', label: 'Motivation — hard to keep going',    ifThen: 'If I feel like giving up, then I\'ll mark one small step done and remind myself why I started.'},
    {id: 'other', label: 'Something else (not on the list)',   ifThen: 'If something holds me up, then I\'ll come back to the path and pick the next small step.'}
  ];

  var paces = [
    {id: 'relaxed', label: 'Relaxed', note: 'Easy, no pressure — the path will take longer', factor: 1.4},
    {id: 'normal',  label: 'Balanced', note: 'A normal pace you can keep up over time', factor: 1.0},
    {id: 'focused', label: 'Fast', note: 'Lots of steps each week — you finish sooner', factor: 0.72}
  ];

  var helpTools = {
    degree: [{go: 'fieldquiz', label: 'Which field suits me'}, {go: 'profile', label: 'My strengths check'}, {go: 'studypaths', label: 'Study paths'}],
    job: [{go: 'profile', label: 'My strengths check'}, {go: 'fieldquiz', label: 'Which field suits me'}, {go: 'cv', label: 'Build a CV'}]
  };

  var questions = {
    degree: [
      {id: 'direction', q: 'Do you already have a field you want to study? (e.g. computing, economics, nursing)', why: 'We\'ll build the steps from it — choosing an institution, entry requirements and scholarships.', helpTools: helpTools.degree,
        options: [{v: 'yes', label: 'Yes, I know'}, {v: 'some', label: 'I have a general direction'}, {v: 'no', label: 'Not yet — help me', help: true}]},
      {id: 'bagrut', q: 'Do you have a full matriculation (bagrut) certificate?', why: 'Most degrees need a full bagrut. Without it, the path starts with a pre-academic programme or completing exams.', options: [{v: 'yes', label: 'Yes, a full bagrut'}, {v: 'partial', label: 'Partial — I\'m missing exams'}, {v: 'no', label: 'I don\'t have a bagrut'}]},
      {id: 'psychometric', q: 'Have you already taken the psychometric exam? (or have an exemption / alternative track)', why: 'It\'s the university entrance exam. If not yet, we\'ll add preparation time to the path.', options: [{v: 'yes', label: 'Yes, I took it / I\'m exempt'}, {v: 'no', label: 'Not yet'}]}
    ],
    job: [
      {id: 'direction', q: 'Do you know what kind of job you\'re looking for?', why: 'A general direction is enough — we\'ll build the steps from it: CV, training and interviews.', helpTools: helpTools.job,
        options: [{v: 'yes', label: 'Yes, I know'}, {v: 'some', label: 'A general direction, not a specific job'}, {v: 'no', label: 'Not yet — help me', help: true}]},
      {id: 'training', q: 'Does the job you want need a course or training first?', why: 'If so, we\'ll add a training step — some courses are funded for discharged soldiers.', options: [{v: 'yes', label: 'Yes, it needs training'}, {v: 'no', label: 'No / not sure'}]}
    ],
    money: [
      {id: 'debt', q: 'Do you have a debt or an overdraft that\'s weighing on you right now?', why: 'If so, the path starts with sorting the debt — there\'s free, discreet support for that.', options: [{v: 'yes', label: 'Yes, a debt or overdraft'}, {v: 'no', label: 'No'}]}
    ],
    travel: [], business: [], marriage: [], license: [], home: [], rest: []
  };

  var depositGoals = {degree: true, business: true, marriage: true, license: true, home: true};

  var onboardingGoalMap = {
    study: 'degree', bagrut_psy: 'degree', job: 'job', big_trip: 'travel',
    business: 'business', marriage: 'marriage', money_order: 'money', fast_money: 'job',
    driving: 'license', own_place: 'home', rest: 'rest'
  };

  var templates = {
    degree: [
      {key: 'explore', weeks: 3, domain: 'education', go: 'fieldquiz', actionLabel: 'Which field suits me', title: 'Choosing a field and a course', detail: 'Start with the big question — what interests you and what you\'re good at. The site\'s tool helps you narrow the field, then you check 2–3 courses and their entry threshold.'},
      {key: 'bagrut', weeks: 20, domain: 'education', branch: 'noBagrut', go: 'studypaths', actionLabel: 'Completion tracks', title: 'Completing your bagrut', detail: 'If units are missing, look at a completion track (a pre-academic programme, evening school or adult bagrut) that meets the threshold for the course you chose.'},
      {key: 'psychoReg', weeks: 2, domain: 'education', branch: 'noPsycho', go: 'psychometric', actionLabel: 'Psychometric planner', title: 'Planning the psychometric', detail: 'Pick an exam date that leaves time to study, and sign up for a prep course. A prep course can be funded from the deposit.', url: HACHVANA},
      {key: 'psychoExam', weeks: 12, domain: 'education', branch: 'noPsycho', go: 'psychometric', actionLabel: 'Psychometric planner', title: 'Studying for and taking the psychometric', detail: 'A focused study period up to the exam at the national centre (NITE). Make sure the score arrives in time for registration.', url: NITE},
      {key: 'apply', weeks: 4, domain: 'education', go: 'studypaths', actionLabel: 'Study paths', title: 'Applying to institutions', detail: 'Apply to the courses you chose. Application dates differ between institutions — check early so you don\'t miss them.'},
      {key: 'funding', weeks: 3, domain: 'money', go: 'deposit', actionLabel: 'Deposit planner', title: 'Arranging funding', detail: 'Release the deposit for studies, check "Dimensions for Studies" and look for scholarships. Start early — some have deadlines.', url: HACHVANA},
      {key: 'accept', weeks: 6, domain: 'education', title: 'Acceptance, placement and paying fees', detail: 'Got an answer? Confirm your place, arrange tuition, and look at housing if you need it.'},
      {key: 'start', weeks: 0, domain: 'education', title: 'First day of studies', detail: 'You made it. In the first week, go to the Dean of Students — there are extra scholarships and allowances for discharged soldiers.'}
    ],
    job: [
      {key: 'target', weeks: 2, domain: 'work', go: 'profile', actionLabel: 'My strengths check', title: 'Setting a direction', detail: 'Start by understanding your strengths and which role fits. The strengths check on the site narrows this down in a few minutes.'},
      {key: 'cv', weeks: 2, domain: 'work', go: 'cv', actionLabel: 'Build a CV', title: 'A ready CV', detail: 'Build a clean CV that translates your service into civilian language — the site\'s tool does exactly that.'},
      {key: 'training', weeks: 16, domain: 'work', branch: 'needTraining', go: 'studypaths', actionLabel: 'Training tracks', title: 'A course or training', detail: 'If the role needs a qualification, pick a course at a recognised institution. Vocational training can be funded from the deposit.', url: HACHVANA},
      {key: 'preferred', weeks: 1, domain: 'work', url: BTL, actionLabel: 'Official information', title: 'Checking "preferred work"', detail: 'If the job is in an approved sector, 6 full months (about 150 working days) within 24 months of discharge earn a grant. Check whether it suits you.'},
      {key: 'search', weeks: 6, domain: 'work', title: 'Searching and applying', detail: 'Apply regularly, keep track of what you sent, and use your network — army friends, the youth centre, groups in the field.'},
      {key: 'interview', weeks: 4, domain: 'work', go: 'interviewsim', actionLabel: 'Interview simulator', title: 'Interviews', detail: 'Prepare for the common questions and learn to describe your army role in civilian language. The site\'s simulator lets you practise without pressure.'},
      {key: 'start', weeks: 0, domain: 'work', title: 'Starting work', detail: 'You got the job. Check your first payslip, your employee rights and the tax credit points on Form 101.'}
    ],
    travel: [
      {key: 'decide', weeks: 2, domain: 'life', title: 'Destination and timing', detail: 'Choose where and for how long — that sets the budget, the visas and the vaccinations.'},
      {key: 'budget', weeks: 4, domain: 'money', go: 'budgetplan', actionLabel: 'Budget planner', title: 'A savings goal for the trip', detail: 'Work out what the trip will cost and set a monthly target. Note: a trip isn\'t an approved use of the deposit — save for it from your own money.'},
      {key: 'preferred', weeks: 1, domain: 'work', url: BTL, actionLabel: 'Official information', title: 'Timing against your discharge rights', detail: 'If you planned preferred work or unemployment benefit, make sure the trip doesn\'t eat into their time window.'},
      {key: 'passport', weeks: 3, domain: 'life', url: GOV, actionLabel: 'Population Authority', title: 'A valid passport', detail: 'Your passport needs to be valid for at least six months after you return. If needed, renew early.'},
      {key: 'visa', weeks: 3, domain: 'life', title: 'Visas and vaccinations', detail: 'Check for each destination whether you need a visa and which vaccinations are recommended (travel health clinic).'},
      {key: 'insurance', weeks: 1, domain: 'life', go: 'insurance', actionLabel: 'Insurance guide', title: 'Travel insurance', detail: 'Get insurance that covers what you\'re planning (treks, extreme sports and so on).'},
      {key: 'booking', weeks: 2, domain: 'life', title: 'Tickets and bookings', detail: 'Book flights and your first accommodation, and keep digital copies of your documents.'},
      {key: 'depart', weeks: 0, domain: 'life', title: 'Off you go', detail: 'On your way. Leave your contact and insurance details with someone at home.'}
    ],
    business: [
      {key: 'idea', weeks: 3, domain: 'business', title: 'Shaping the idea', detail: 'Put into one sentence what you sell, to whom and why from you — and check there\'s real demand.'},
      {key: 'plan', weeks: 5, domain: 'business', title: 'A business plan', detail: 'A simple plan: costs, expected income and the break-even point. Free support is available at the youth centre and the department.'},
      {key: 'funding', weeks: 4, domain: 'money', go: 'deposit', actionLabel: 'Deposit planner', title: 'Funding', detail: 'You can use the deposit to open a business, and check loan funds for young and discharged self-employed people.', url: HACHVANA},
      {key: 'register', weeks: 3, domain: 'business', title: 'Registering with the authorities', detail: 'Open a file (exempt/licensed dealer) with the Tax Authority and arrange National Insurance.'},
      {key: 'marketing', weeks: 4, domain: 'business', title: 'Marketing and first customers', detail: 'A basic presence and your first customers — they\'re the most important feedback.'},
      {key: 'open', weeks: 0, domain: 'business', title: 'Opening the business', detail: 'You\'re off. Track income and expenses from day one.'}
    ],
    marriage: [
      {key: 'plan', weeks: 4, domain: 'life', title: 'Date, style and budget', detail: 'Decide together on a date, size and style, and a budget — the base for everything else.'},
      {key: 'save', weeks: 10, domain: 'money', go: 'budgetplan', actionLabel: 'Budget planner', title: 'A savings goal', detail: 'Break the budget down into a monthly target up to the date.'},
      {key: 'deposit', weeks: 2, domain: 'money', go: 'deposit', actionLabel: 'Deposit planner', title: 'Using the deposit for marriage', detail: 'Marriage is an approved use of the deposit — apply through your personal area.', url: HACHVANA},
      {key: 'venue', weeks: 6, domain: 'life', title: 'Venue and suppliers', detail: 'Book the venue, catering and main suppliers. Compare offers and book the popular ones early.'},
      {key: 'invites', weeks: 8, domain: 'life', title: 'Invitations and final arrangements', detail: 'Guest list, invitations, seating and last coordination.'},
      {key: 'wedding', weeks: 0, domain: 'life', title: 'Mazal tov', detail: 'The big day. Enjoy it — the planning worked.'}
    ],
    license: [
      {key: 'green', weeks: 2, domain: 'life', url: GOV, actionLabel: 'Official info', title: 'Green form and eye test', detail: 'Open a licence application (the "green form"): an eye test, a health declaration and a photo. The exact details are on the Ministry of Transport site.'},
      {key: 'theory', weeks: 4, domain: 'education', title: 'Theory study and test', detail: 'Study from the official question bank and take the test. Once you pass, practical lessons start.'},
      {key: 'fund', weeks: 1, domain: 'money', go: 'deposit', actionLabel: 'Deposit planner', url: HACHVANA, title: 'Funding lessons from the deposit', detail: 'Driving lessons are one of the approved uses of the personal deposit. You apply in your personal area.'},
      {key: 'lessons', weeks: 10, domain: 'life', title: 'Driving lessons', detail: 'Choose a licensed instructor or driving school and set a steady lesson rhythm.'},
      {key: 'test', weeks: 3, domain: 'life', title: 'Practical test', detail: 'Take the test. If you don\'t pass the first time — many people don\'t; book a retest.'},
      {key: 'licensed', weeks: 0, domain: 'life', title: 'Licence in hand', detail: 'Drive carefully, following the new-driver rules.'}
    ],
    home: [
      {key: 'afford', weeks: 1, domain: 'money', go: 'apartment', actionLabel: 'First apartment', title: 'What rent fits me', detail: 'Work out what you can pay each month without getting stuck. The "First apartment" tool does the maths.'},
      {key: 'rights', weeks: 1, domain: 'money', go: 'total', actionLabel: 'Everything I may get', title: 'Housing rights and help', detail: 'Check what applies: help for lone soldiers, discounted-housing lotteries, and using the personal deposit for housing.'},
      {key: 'deposit', weeks: 2, domain: 'money', go: 'deposit', actionLabel: 'Deposit planner', url: HACHVANA, title: 'The personal deposit for housing', detail: 'Housing is one of the deposit\'s uses. What exactly is allowed (buying or renting) and when — see your personal area.'},
      {key: 'search', weeks: 6, domain: 'life', title: 'Searching and viewing', detail: 'Visit several places at different times of day; check damp, noise, water pressure and reception.'},
      {key: 'lease', weeks: 1, domain: 'life', title: 'Lease and guarantees', detail: 'Read the lease before signing, ask which guarantees are needed, and photograph the flat on move-in day.'},
      {key: 'arnona', weeks: 1, domain: 'money', go: 'deadlines', actionLabel: 'My dates', title: 'Arnona and your address', detail: 'Update the municipality. Discharged soldiers can get an arnona exemption for a limited time after discharge — check early.'},
      {key: 'movedin', weeks: 0, domain: 'life', title: 'In your new home', detail: 'You have a place of your own. Good luck!'}
    ],
    rest: [
      {key: 'pause', weeks: 2, domain: 'life', title: 'Time to reset', detail: 'Resting is allowed. Sleep, movement, people you feel good with — no timetable and no guilt.'},
      {key: 'dates', weeks: 1, domain: 'money', go: 'deadlines', actionLabel: 'My dates', title: 'Only what has a deadline', detail: 'Even while resting, know which dates are close (for example the National Insurance exemption) so no right expires.'},
      {key: 'talk', weeks: 1, domain: 'life', go: 'distress', actionLabel: 'Help and talk', title: 'Talk to someone', detail: 'If rest feels heavy rather than refreshing, talk to a friend, family or a professional. No need to wait for a crisis.'},
      {key: 'direction', weeks: 4, domain: 'education', go: 'guided', actionLabel: 'Personal guidance', title: 'A first direction', detail: 'When you feel ready, answer a few short questions and get a first direction.'},
      {key: 'ready', weeks: 0, domain: 'life', title: 'Ready to move on', detail: 'Back in motion, at your own pace.'}
    ],
    money: [
      {key: 'map', weeks: 1, domain: 'money', go: 'budgetplan', actionLabel: 'Budget planner', title: 'Mapping income and spending', detail: 'Write down what comes in and what goes out. The site\'s budget planner does it in a few minutes — you can\'t plan without it.'},
      {key: 'rights', weeks: 2, domain: 'money', go: 'total', actionLabel: 'Everything I may get', title: 'Claiming your discharge rights', detail: 'Make sure you got the grant, and check exemptions (council tax, National Insurance) and tax credit points — that\'s money you\'re owed.', url: HACHVANA},
      {key: 'debt', weeks: 8, domain: 'money', branch: 'hasDebt', title: 'Dealing with debt / overdraft', detail: 'List your debts by interest rate and start with the most expensive. You can ask the bank to spread or consolidate them.'},
      {key: 'emergency', weeks: 12, domain: 'money', title: 'An emergency fund', detail: 'Savings set aside for when you need them, in an amount that suits you.'},
      {key: 'save', weeks: 8, domain: 'money', title: 'Regular saving', detail: 'A fixed monthly deposit, even a small one. Look at simple, safe saving options.'},
      {key: 'balanced', weeks: 0, domain: 'money', title: 'A stable budget', detail: 'You\'re in control: you know what comes in, what goes out, and you have a safety cushion.'}
    ]
  };

  var moneyCopy = {
    navTitle: 'Splitting your money',
    title: 'How to split your money well',
    lead: 'At discharge two separate amounts are waiting for you. They behave completely differently — and it would be a shame to waste them. Here is a smart split.',
    noData: 'We haven\'t worked out your amounts yet. You can see an estimate in the deposit planner, then come back here.',
    estimateLabel: 'Estimated',
    estimateNote: 'The amounts here are estimated from your type and length of service, and are index-linked (they change month to month). The exact figure is in your personal area on the Discharged Soldiers Department and Fund website.',
    planNote: 'This is a starting suggestion — not a rule. Adjust the split to your situation.',
    grantTitle: 'Discharge grant',
    grantTag: 'Free money',
    grantDesc: 'Paid into your bank account with no conditions, for any purpose. Usually within 60 days (lone soldiers get an advance within about two weeks). Without a plan it tends to disappear within months.',
    depositTitle: 'Personal deposit',
    depositTag: 'For approved goals',
    depositDesc: 'For the first 5 years it\'s released only for a purpose recognised by law. After 5 years it moves to your bank automatically and can be used for anything. Use is in Israel only.',
    approvedTitle: 'What the deposit funds',
    approved: ['Studies / higher education', 'Vocational training', 'Driving lessons', 'Buying a home or land', 'Opening a business', 'Marriage'],
    planTitle: 'A suggested split for you',
    fromGrant: 'From the grant (free)',
    fromDeposit: 'From the deposit (for a goal)',
    emergency: 'Emergency fund',
    emergencyWhy: 'A safety cushion. The amount is up to you.',
    flexible: 'Flexible — a trip, setting-up costs or savings',
    flexibleWhy: 'Whatever is left of the grant, for what matters to you.',
    toGoalWhy: 'Aimed at the goal you picked (an approved use of the deposit).',
    // owner (2 Dec 2026): facts only, no financial advice
    tipsTitle: 'Key facts about the grant and the deposit',
    tips: [
      'Tax credit points for the 36 months after discharge: 2 points if you served 23 months or more (22 for women), one point for 12–23 months. They are not automatic: you ask for them on Form 101 with your employer.',
      'The discharge grant is free money. It goes into your bank account and can be used for anything.',
      'In the first 5 years the deposit is only for the purposes set in law: studies and the psychometric exam, courses and vocational training, a business, driving lessons, marriage, and a home. Only within Israel.',
      'After 5 years the balance moves automatically to your bank account and can be used for anything.',
      'The deposit is used only through the personal area on the Division\'s site, at no cost.'
    ],
    openDeposit: 'Deposit planner',
    openBudget: 'Budget planner',
    openRights: 'Everything I may get',
    fromSignupMoney: 'I matched the suggestion to the goals you picked.'
  };

  return {ui: ui, types: types, obstacles: obstacles, paces: paces, questions: questions, templates: templates, helpTools: helpTools, depositGoals: depositGoals, onboardingGoalMap: onboardingGoalMap, money: moneyCopy};
});
