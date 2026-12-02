/*
 * onboarding-copy.en.js — window.TCOnboardingCopyEn: the English version of
 * every string in the sign-up questionnaire. Same shape and the same option
 * keys as onboarding-copy.he.js (the Hebrew file is the source of truth);
 * onboarding-ui.js picks this one when the app is in English.
 */
(function (root) {
  'use strict';
  var C = {
    welcome: {
      brand: 'Momentum', brandSub: 'Soldier Transition Companion',
      title1: 'Thank You', title2: 'for Your Service',
      thanks: 'We deeply appreciate your\ncommitment and contribution\nto Israel and our people.',
      next: 'Your next chapter\nis just beginning.',
      support: 'We\'re here to support you\nin your transition to civilian life —\non your terms.',
      features: [['compass', 'Explore Opportunities'], ['signpost', 'Make Informed Decisions'], ['trophy', 'Achieve Your Goals']],
      private: 'Stays on your phone.', privacy: 'Privacy',
      start: 'Let\'s Get Started', howLong: 'A few short questions, and you can skip any of them.'
    },
    intro: {
      title: 'Thank you for your service. Really.',
      line: 'Up to 12 short questions, and we\'ll show you how much money you\'re owed, which scholarships are worth checking and what your next step is.',
      lead: 'Up to 12 short questions, and we\'ll show you:',
      points: ['How much money you\'re owed', 'Which scholarships are worth checking', 'What your next step is'],
      small: 'Everything stays on your phone, and nothing is mandatory — you can skip any question. Only if you turn on online backup or sharing with AI does some of it leave the phone. For ages 18 and over. Run by Momentum, the companion for discharged soldiers.',
      // lone-hesder: the hesder card counts only the active months; the yeshiva-month rate is not published
      hesder: 'For {A} months of active service: grant ≈ {X} ₪ · deposit ≈ {Y} ₪', hesderSmall: 'The yeshiva months add to the amount. The full amount is in your personal area.', hesderAssumed: 'Based on 17 months, the usual track',
      privacyLink: 'Privacy policy and contact',
      start: 'Let\'s start', later: 'Later', laterNote: 'You can look around without filling anything in.'
    },
    buttons: { next: 'Next', finish: 'Done', back: 'Back', skip: 'Skip', stop: 'Stop now and continue later', yes: 'Yes', no: 'No' },
    done: { saved: 'Saved ✓', savedName: 'Great, {name} ✓' },
    questions: [
      {
        id: 'q1', why: 'So we can talk to you by name, in the way that suits you.', short: 'Name', kind: 'name',
        title: 'What\'s your name, and how should we address you?',
        nameLabel: 'First name',
        legend: 'Address me as:',
        options: [ ['m', 'Male'], ['f', 'Female'], ['n', 'Doesn\'t matter'] ]
      },
      {
        id: 'q2', why: 'From the dates we work out how many months you served — that sets your grant, your deposit and your key dates.', short: 'Service dates', kind: 'dates',
        title: 'When did you enlist in the army or national service, and when were you discharged?',
        enlist: 'Enlistment date', discharge: 'Discharge date',
        monthChip: 'I only remember the month, not the day',
        statusLegend: 'Service status',
        statuses: [ ['done', 'Discharged'], ['notYet', 'Not discharged yet'], ['keva', 'Went on to career service (keva) after compulsory'] ],
        chips: [
          ['notYet', 'I haven\'t been discharged yet'],
          ['keva', 'After compulsory service I went on serving as paid career staff (keva)']
        ],
        stageLegend: 'Which stage of service are you in now?',
        stages: [ ['compulsory', 'Compulsory army service'], ['national', 'National or civil service'], ['keva', 'I finished compulsory service and I\'m now in keva (paid career service)'] ],
        expectedLabel: 'When is your discharge?', kevaEndLabel: 'When did your compulsory service end?', kevaExitLabel: 'When do you leave keva, roughly?',
        monthsConfirm: 'That comes to {N} months of service. Right?', monthsConfirmPre: 'By discharge that comes to {N} months of service. Right?', monthsConfirmKeva: 'Compulsory service comes to {N} months. Right?',
        monthsFix: 'Correct it', monthsExact: 'How many months exactly?',
        // lone-hesder (2 Dec 2026): the hesder chip, branch 2.7 and the SHAT stage
        hesderChip: 'I served in the hesder yeshiva track', enlistHesder: 'Enlistment date (induction)',
        stageShalat: 'In the hesder track, and I am now at the yeshiva (SHAT)',
        expectedShalat: { m: 'When are you discharged?', f: 'When are you discharged?', n: 'When is the discharge?' },
        monthsConfirmHesder: 'That is {N} months, including the yeshiva. Right?', monthsConfirmPreHesder: 'Until discharge that is {N} months, including the yeshiva. Right?',
        activeLegend: 'How many months were you in active service, in uniform?', activeLegendPre: 'How many months of active service does your track have?',
        activeOptions: [ ['17', '17'], ['18', '18'], ['other', 'Another number'], ['idk', 'I don\'t remember'] ],
        activeOther: 'Number of months'
      },
      {
        id: 'q3', why: 'Your type of service affects the amounts and some of your rights. It\'s on your service confirmation (discharge certificate / personal area). "Combat support" is an official army category — not sure? Pick the closest and fix it later.', short: 'Service type', kind: 'single',
        title: 'What was your type of service?', titleServing: 'What is your type of service?',
        options: [
          ['combat', 'Combat soldier'],
          ['support', 'Combat support'],
          ['other', 'Another army role (not combat or combat support)'],
          ['national', 'National service'],
          ['civ_mid', 'Civil service, intermediate track'],
          ['civ_split', 'Civil service, split track']
        ]
      },
      {
        id: 'q4', why: 'The colour is on your discharge certificate, and some scholarships and benefits depend on it. Not sure? You can pick "don\'t know".', short: 'Discharge certificate', kind: 'single',
        title: 'What colour was the honourable discharge certificate you got from the army?',
        titleExpected: 'What colour honourable discharge certificate do you expect?',
        options: [ ['gold', 'Gold'], ['silver_combat', 'Silver-combat'], ['silver', 'Silver'], ['bronze', 'Bronze'], ['none', 'I didn\'t get one'], ['unknown', 'I don\'t know, I\'ll check later'] ]
      },
      {
        id: 'q5', why: 'Anyone who has done reserve duty since the war is entitled to extra benefits — in tax, grants and studies.', short: 'Reserves', kind: 'single',
        title: 'Have you done reserve duty since 7 October 2023?',
        options: [ ['no', 'No (or not called up yet)'], ['yes_combat', 'Yes, in a combat unit'], ['yes_noncombat', 'Yes, in a non-combat unit'] ]
      },
      {
        id: 'q6', why: 'So we know what matters to you right now — work, studies or finding a direction.', short: 'Right now', kind: 'multi',
        title: 'What are you doing these days? You can pick more than one',
        options: [
          ['work_full', 'Working full time'],
          ['work_part', 'Working part time'],
          ['work_preferred', 'Working in "preferred work" (farming, construction, industry and more)'],
          ['job_seeking', 'Looking for work'],
          ['studying', 'Studying for a degree, at college or a practical-engineering course'],
          ['training', 'On a course or vocational training'],
          ['mechina', 'At a pre-academic programme or completing matriculation'],
          ['not_working', 'Not working right now (travelling, taking a break)']
        ],
        exclusive: ['not_working']
      },
      {
        id: 'q7', why: 'This shows which study tracks are open to you and what you can still complete.', short: 'Education', kind: 'chips-rows',
        title: 'What have you studied so far?',
        scores: {
          bagrutLabel: 'Roughly, what is your bagrut average?', bagrutHint: 'Including the bonus for advanced (5-unit) subjects. An estimate is fine.', bagrutPh: 'e.g. 95',
          bagrutBands: [ ['lo', 'Under 90'], ['mid', '90–100'], ['hi', '100–110'], ['top', '110 and up'], ['na', 'Not sure'] ],
          psyLabel: 'Roughly, what is your psychometric score?', psyHint: 'Out of 800. An estimate is fine.', psyPh: 'e.g. 620',
          psyBands: [ ['lo', 'Under 550'], ['mid', '550–620'], ['hi', '620–680'], ['top', '680 and up'], ['na', 'Don\'t remember'] ],
          errBagrut: 'A bagrut average is between 0 and 130', errPsy: 'A psychometric score is between 200 and 800', optional: 'Optional. You can leave it empty.'
        },
        rows: [
          { key: 'bagrut', label: 'Do you have a matriculation (bagrut) certificate?', options: [ ['full', 'Full bagrut'], ['partial', 'Partial bagrut — I\'m missing subjects'], ['none', 'I finished 12th grade without a bagrut'], ['no12', 'I didn\'t finish 12th grade'], ['abroad', 'I studied abroad'], ['unknown', 'Not sure'] ] },
          { key: 'psychometric', label: 'Have you taken the psychometric exam?', options: [ ['done', 'Yes, I took it'], ['planning', 'Not yet, but I want to'], ['no', 'I\'m not planning to'] ] },
          { key: 'prior', label: 'Have you studied anything since high school?', options: [ ['none', 'Not yet'], ['course', 'A vocational course'], ['practical_eng', 'Practical engineer or technician'], ['degree_started', 'I started a degree'], ['degree_done', 'I have a degree'] ] }
        ]
      },
      {
        id: 'q8', why: 'Some benefits (for example a council-tax exemption and grants for outlying areas) depend on the address on your ID card.', short: 'Address', kind: 'locality',
        title: 'Which city or town is on your ID card?',
        elsewhereChip: 'I actually live somewhere else',
        actualLabel: 'Where do you actually live?',
        regionLegend: 'I couldn\'t find the town in the list. Which region is it in?',
        regions: [ ['north', 'North'], ['haifa', 'Haifa area'], ['center', 'Centre'], ['tel_aviv', 'Tel Aviv area'], ['jerusalem', 'Jerusalem area'], ['south', 'South'], ['judea_samaria', 'Judea and Samaria'] ]
      },
      {
        id: 'q9', why: 'Where you live affects rights such as a council-tax exemption and help with rent.', short: 'Housing', kind: 'single',
        title: 'Where are you living now?',
        options: [ ['parents', 'With my parents or family'], ['rent', 'In a rented flat'], ['own', 'In my own flat (I bought it)'], ['soldier_home', 'In a soldiers\' home, a lone-soldier flat or on a kibbutz'], ['unsettled', 'I don\'t have a fixed place yet'] ]
      },
      {
        id: 'q10', why: 'Why we ask: some scholarships and benefits are meant especially for these situations. You can also skip.', short: 'Special situations', kind: 'multi',
        title: 'Is any of these true for you?',
        options: [
          ['lone', 'During my service I was recognised as a lone soldier'],
          ['oleh', 'I immigrated to Israel, and during my service I was listed as a new immigrant'],
          ['tashmash', 'During my service my parents got monthly money from the army because they were struggling (tashmash)'],
          ['minority', 'I\'m from the Arab, Bedouin, Druze or Circassian community'],
          ['ethiopian', 'My family immigrated from Ethiopia'],
          ['haredi', 'I grew up in the Haredi community'],
          ['wounded', 'I was wounded in service'],
          ['orphan', 'My father or mother was killed in the security services before I turned 21']
        ],
        closers: [ ['none', 'None of these'], ['undisclosed', 'I\'d rather not say'] ],
        // lone-hesder: branch 10.2, only when "lone" is picked. Kept on this device only, never sent to the AI.
        loneTypeLegend: 'On what basis were you recognised as a lone soldier?',
        loneTypes: [ ['abroad', 'My parents live abroad'], ['shlichut', 'My parents are on an official mission abroad'], ['no_support', 'I have no contact with my parents, or cannot live with them'], ['orphan_both', 'Both my parents have passed away'], ['undisclosed', 'I prefer not to answer'] ]
      },
      {
        id: 'q11', why: 'So the app starts from what matters most to you right now. Your answer stays on your phone only.', short: 'What\'s hard', kind: 'multi', max: 3,
        title: 'What\'s hardest for you right now? Pick up to 3',
        options: [
          ['money', 'Money: it\'s hard to get by, and my parents can\'t help'],
          ['direction', 'Deciding what to study or what work to do'],
          ['job', 'Finding a job'],
          ['rights', 'Understanding what I\'m owed and how to claim it'],
          ['housing', 'Housing'],
          ['mood', 'Mood, stress or sleep'],
          ['lonely', 'Loneliness, it\'s hard without the army\'s framework']
        ],
        closers: [ ['none', 'Nothing special, I\'m fine'], ['undisclosed', 'I\'d rather not say'] ]
      },
      {
        id: 'q12', why: 'Your personal plan will be built around these goals — you can always change them.', short: 'Goals', kind: 'goals', last: true,
        title: 'What are your goals? What matters most to you?', sub: 'You can pick several',
        options: [
          ['study', 'Study (a degree, practical engineering or a vocational course)'],
          ['job', 'Find a good job'],
          ['fast_money', 'Earn fast in work that earns a state grant (farming, hotels, construction and more)'],
          ['big_trip', 'A big trip abroad'],
          ['business', 'Start a business'],
          ['driving', 'Get a driving licence'],
          ['own_place', 'Move into my own place (rent or buy)'],
          ['bagrut_psy', 'Complete matriculation or take the psychometric exam'],
          ['marriage', 'Wedding / building a home'],
          ['money_order', 'Sort out my money and understand what I\'m owed'],
          ['rest', 'Rest and reset first'],
          ['unsure', 'I don\'t know yet']
        ],
        textLabel: 'Want to say it in your own words?',
        textPlaceholder: 'For example: save for a trip to South America and then study economics',
        studyPlaceholder: 'What would you like to study? (optional)',
        firstLegend: 'Where shall we start?'
      }
    ],
    money: {
      post: 'Grant ≈ {X} ₪ · Deposit ≈ {Y} ₪',
      pre: 'Expected at discharge: Grant ≈ {X} ₪ · Deposit ≈ {Y} ₪',
      keva: 'For compulsory service: Grant ≈ {X} ₪ · Deposit ≈ {Y} ₪',
      small: 'An estimate from what you told us. The amount that counts is in your personal area on the Discharged Soldiers Department website.',
      none: 'From what you told us, you may not be entitled to a grant or deposit. Worth checking in your personal area on the department\'s website.',
      medical: 'A medical discharge comes with a grant and deposit even after short service. You can see the amount in your personal area.',
      calcLegend: 'The calculation is different for male and female soldiers. Which should we use?',
      calcM: 'As a male soldier', calcF: 'As a female soldier'
    },
    errors: {
      'V-ENLIST-FUTURE': 'The enlistment date can\'t be in the future.',
      'V-ENLIST-OLD': 'That enlistment date looks too early. Could you check the year?',
      'V-DISCHARGE-FUTURE': "That discharge date hasn't come yet. If you haven't been discharged, tick 'not discharged yet'.",
      'V-LONG': 'That is more than 5 years between enlistment and discharge. Could you check the dates? (Career service has its own option below.)',
      'V-DATE-NEEDED': "Your enlistment date is what the rights are calculated from. If you'd rather not now, tap 'Skip'.",
      'V-ORDER': 'The discharge date needs to be after the enlistment date.',
      'V-EXPECTED-PAST': 'That date has already passed. If you\'ve been discharged, untick "I haven\'t been discharged yet".',
      'V-EXPECTED-FAR': 'That looks too far away. Could you check the month again?',
      'V-KEVA-ORDER': 'Leaving keva needs to be after the end of compulsory service.',
      'V-KEVA-PAST': 'That date has already passed.',
      'V-MONTHS': 'The number of months needs to be between 1 and 60.',
      'V-ACTIVE-OVER': 'That is more than the whole track. Fix it?', 'V-ACTIVE-RANGE': 'The number of months needs to be between 1 and 36.', // lone-hesder
      'V-MAX3': 'You can pick up to 3. To choose something else, untick one first.',
      'V-PREFERRED-START': 'That month hasn\'t come yet.',
      'S-STORAGE': 'I couldn\'t save on your phone. The browser may be in private mode, or out of space. You can carry on, but your answers will only be kept until the page closes.'
    },
    stop: { title: 'Stop here? What you\'ve answered is already saved, and you can carry on whenever suits you.', continue: 'Continue later', back: 'Back to the question' },
    home: {
      later: { text: 'Get to know you in three minutes, and show you what you\'re owed', btn: 'Start' },
      inProgress: { text: '{N} questions left. Carry on?', btn: 'Carry on' },
      migrated: { text: 'We filled in what you\'d already told us. {N} more questions to go.', btn: 'Carry on' }
    },
    ui: {
      questionOf: 'Question {N} of {M}', of: 'of', appName: 'Momentum',
      restore: 'Used the app on another phone? Restore from a backup ›',
      locPlaceholder: 'Start typing, e.g. Beer',
      locNone: 'We couldn\'t find a town with that name — you can leave it as you wrote it and choose a region below.',
      locRegionFound: 'Which region of the country is {X} in?',
      locRegionMissing: 'We couldn\'t find the town in the list. Which region is it in?',
      locBrowse: 'Rather not type? Pick from the list',
      locLetter: 'First letter',
      locCount: '{N} towns starting with {L} — tap yours:',
      locZero: 'No towns start with {L}.',
      studyAria: 'What to study',
      details: 'My details', change: 'Change', notYet: 'Not answered yet',
      restart: 'Start the questionnaire again', restartConfirm: 'Your answers stay marked, and you can change each one. Continue?',
      wipe: 'Delete all my details', wipeConfirm: 'Delete all your details from this phone? This can\'t be undone.',
      kevaLeft: 'When did you leave keva?', picked: '{N} selected', moneyHead: 'From what you told us'
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  if (root) root.TCOnboardingCopyEn = C;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
