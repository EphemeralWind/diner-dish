// All the words and numbers. Tweak jokes and balance here; no game logic in this file.

const PAL = {
  tomato: 0xe0402f, deep: 0x8f1d1a, butter: 0xffe6a3, cream: 0xfff6dd, mint: 0x8fd8c1, teal: 0x1f7a74,
  ink: 0x2a1512, chrome: 0xcfd8dc, wood: 0xb06a3b, pink: 0xff8fa3, mustard: 0xf4b223, grass: 0x6bab3c
};

const PLATE_NAMES = [
  ['Plato', '#2f6fd0'], ['Plate Winslet', '#e0402f'], ['Chip', '#f4a300'], ['Definitely Not A Bowl', '#1f9a7a'],
  ['License Plate', '#7a4fd0'], ['Sir Dishalot', '#d0408f'], ['Tectonic Tim', '#6b4a2f'], ['Platey McPlateface', '#00a0c8'],
  ['Fine China Fiona', '#1b3c8f'], ['Saucer Boy', '#5f9a1f'], ['Dishany', '#ff6f61'], ['Ceramic Kevin', '#5a6470'],
  ['Plate Expectations', '#a8322a'], ['Dish Is Fine', '#e06a00'], ['Microwave Mike', '#3a3a3a'], ['Tupperwarren', '#38b6b0']
];

// slip: how hard the food slides when you change direction. Over ~0.5 is a cry for help.
const FOODS = {
  burger:    { name: 'burger',            slip: .30, tip: 1 },
  spaghetti: { name: 'spaghetti',         slip: .27, tip: 1 },
  pizza:     { name: 'pizza',             slip: .24, tip: .9 },
  pancakes:  { name: 'pancakes',          slip: .36, tip: 1.2, from: 1 },
  jello:     { name: 'sentient jello',    slip: .46, tip: 1.7, from: 2 },
  pea:       { name: 'single $48 pea',    slip: .50, tip: 2.4, from: 3 },
  water:     { name: 'well done water',  slip: .40, tip: 1.4, from: 2 }
};

// eat: seconds spent eating off your face. patience: seconds before they leave a review.
const GUESTS = {
  brenda: { name: 'Brenda', from: 1, w: 3, patience: 34, eat: 6, tip: 1,
    order: ['I have a reservation at 7:00. It is 7:01.', 'I know the owner.', 'Is this gluten?'],
    eat_: ['The plate is LOOKING at me.', 'I asked for no ceramic.'],
    done: ['Leaving 1 star. Food was perfect.', 'I will be calling corporate.'],
    rage: ['I want to speak to the plate\'s manager.'],
    review: [5, 'Food was perfect. 1 star.'], bad: 'The plate made eye contact and walked away.' },
  chad: { name: 'Chad', from: 1, w: 3, patience: 40, eat: 4.5, tip: 1.1,
    order: ['How much protein is in the napkins?', 'I\'m bulking. For what? Yes.'],
    eat_: ['Bro this plate is only 2 pounds.', 'One more set.', 'LIGHTWEIGHT BABY'],
    done: ['Good plate. Great pump.', 'See you on leg day, king.'],
    rage: ['I\'m losing gains in real time.'],
    review: [5, 'Curled the plate for 3 sets of 12. Decent food too.'], bad: 'Went catabolic at table 4.' },
  kaylee: { name: 'Kaylee', from: 1, w: 3, patience: 42, eat: 5, photo: 3, tip: .8,
    order: ['Do you guys do collabs?', 'Is the lighting always like this?'],
    eat_: ['Okay now eat it but casually.', 'Phone eats first.'],
    done: ['I\'ll pay you in exposure.', 'Link in bio for the plate.'],
    rage: ['Storytime: a diner RUINED my life.'],
    review: [4, 'Cute plate. Terrible angles. 11k likes.'], bad: 'Part 1 of 47: the diner that ghosted me.' },
  nana: { name: 'Nana', from: 1, w: 2, patience: 55, eat: 8, tip: .9, clean: true,
    order: ['You look thin, plate.', 'Back in my day plates were radioactive.'],
    eat_: ['We do not waste food in this house.', '*licking noises*'],
    done: ['Not a crumb left, sweetheart.'],
    rage: ['I\'m not mad. I\'m disappointed.'],
    review: [5, 'Such a polite plate. I licked it. Love, Nana.'], bad: 'I waited so long I met a new husband.' },
  kevin: { name: 'Kevin from Finance', from: 2, w: 2, patience: 32, eat: 5, tip: 1.3,
    order: ['Per my last order,', 'Let\'s circle back to my fries.'],
    eat_: ['Can we take this plate offline?', 'Great synergy in this sauce.'],
    done: ['Can you split this 14 ways?', 'I\'m expensing the plate.'],
    rage: ['This could have been an email.'],
    review: [4, 'Solid Q4 lunch. Plate exceeded KPIs.'], bad: 'No deliverables were delivered.' },
  greg: { name: 'Baby Greg', from: 2, w: 2, patience: 36, eat: 4.5, tip: 1, threat: 4.5, threatVerb: 'YEETS IN',
    order: ['goo goo (hostile)', 'my dad is a lawyer'],
    eat_: ['mlem', 'it\'s all over my hands. good.'],
    done: ['plate go bye bye'], act: ['YEET'],
    rage: ['WAAAAAAAAAH'],
    review: [5, 'ajshdkjh 5 stars'], bad: 'waaaaah (translated from baby)' },
  raccoon: { name: 'Normal Human Man', from: 2, w: 2, patience: 45, eat: 3, tip: 1.2, any: true, clean: true,
    order: ['one (1) garbage please', 'I am a normal human man with a job'],
    eat_: ['*washes the burger*', 'yum. taxes.'],
    done: ['I must return to my human house.'],
    rage: ['*knocks over the bin on the way out*'],
    review: [5, 'as a human i enjoyed eating with my human hands'], bad: 'my wife (also human) is upset' },
  stavros: { name: 'Wedding Uncle', from: 3, w: 2, patience: 40, eat: 5, tip: 1.6, threat: 4.5, threatVerb: 'OPA IN',
    order: ['My niece is getting married!', 'Bring your FINEST plates.'],
    eat_: ['Such a beautiful plate. What a shame.', 'I am getting emotional.'],
    done: ['You know what time it is.'], act: ['OPAAAAA!'],
    rage: ['I will dance somewhere else.'],
    review: [5, 'Smashed. Literally.'], bad: 'No plates to smash. The marriage is cursed.' },
  inspector: { name: 'Health Inspector', from: 4, w: 2, patience: 38, eat: 6, tip: 2.6, picky: true,
    order: ['*clicks pen*', 'I smell a dirty plate.'],
    eat_: ['*writes something down*', 'Is the chef a shoe?'],
    done: ['Fine. You may continue to exist.'],
    rage: ['*writes for a very long time*'],
    review: [5, 'Grade A. The plate has better hygiene than the chef.'], bad: 'Grade: the letter after F.' }
};

const CHEF = {
  ready: ['HANDS! Oh wait. You don\'t have hands.', 'ORDER UP, DISHBAG!', 'It\'s hot. You\'re ceramic. Deal with it.', 'SERVICE! Before I cry!', 'Take it. TAKE IT.'],
  drop: ['THAT WAS MY BEST ONE', 'I went to school for this.', 'The floor didn\'t order that!'],
  late: ['They left. I\'ll eat it. Alone. Again.']
};

const CAUSES = {
  roomba: ['a robot vacuum with a knife taped to it', 'STABBED BY A VACUUM'],
  cat: ['a cat, who maintained eye contact the whole time', 'THE CAT DID IT ON PURPOSE'],
  greg: ['a baby with a rocket arm', 'YEETED BY AN INFANT'],
  stavros: ['someone else\'s wedding', 'OPA\'D'],
  bonk: ['running full speed into furniture', 'SKILL ISSUE']
};

const EULOGIES = [
  'Dishwasher safe. Not vacuum safe.', 'Survived by two saucers and a gravy boat.',
  'Died doing what it hated: working.', 'Gone, but still stuck to the floor.', 'Never even got to be decorative.',
  'Only two days from retirement.', 'It is in the big cupboard now.', 'In lieu of flowers, please send glue.'
];

const LINES = {
  serve: ['SLAY', 'SERVED', 'DISH IS WHAT YOU CAME FOR', 'ABSOLUTELY PLATED', 'LET HIM COOK', 'W PLATE'],
  floor: ['5 SECOND RULE', 'THEY\'LL NEVER KNOW', 'EXTRA SEASONING'],
  drop: ['BRO.', 'IT\'S FINE. IT\'S FINE.', 'FLOOR SPAGHETTI ERA', 'NOBODY SAW THAT'],
  streak: { 3: 'LOCKED IN', 5: 'HE\'S PLATING LIKE HIM', 8: 'UNEMPLOYED BEHAVIOR', 12: 'CERTIFIED DISH PIT GOAT' }
};

const PERKS = [
  { id: 'heal',    name: 'Therapy',                 text: 'Fixes every crack. Emotionally, too.' },
  { id: 'adopt',   name: 'Thrift store adoption',   text: 'One more plate joins the squad. Smells like attic.' },
  { id: 'shoes',   name: 'Fresh kicks',             text: 'Run 12% faster. Do not crease them.' },
  { id: 'grip',    name: 'Grippy socks',            text: 'Food slides 25% less. You earned a vacation.' },
  { id: 'main',    name: 'Main character energy',   text: 'Tips up 30%. Insufferable at parties.' },
  { id: 'wash',    name: 'Dishwasher goes brrr',    text: 'The spa works twice as fast.' },
  { id: 'gas',     name: 'Gaslight the customers',  text: '"You just got here." Patience up 20%.' },
  { id: 'rule',    name: 'Ten second rule',         text: 'Science has advanced. Floor food lasts twice as long.' },
  { id: 'hp',      name: 'Melamine era',            text: 'Every plate survives one more hit.' },
  { id: 'cat',     name: 'Catnip subscription',     text: 'The cat naps twice as long. She is thriving.' },
  { id: 'union',   name: 'Join a union',            text: 'Walkouts only cost half a star.' }
];

const SHIFTS = [
  ['The lunch rush', 'There is a cat. She has plans.'],
  ['Brunch', 'Someone taped a knife to the robot vacuum.'],
  ['Wedding reception', 'The uncle is here. He keeps saying "opa" and looking at you.'],
  ['Health inspection', 'Dirty plates will be judged. So will you.'],
  ['Mother\'s Day', 'The vacuum has a friend now. Also armed.'],
  ['Free refills day', 'Management is sorry.']
];
