// Where to get help when it's more than "stuck". England / UK services,
// checked against nhs.uk ("Where to get urgent help for mental health").
// traverse is not a crisis service; it points to the people who are.
// If you edit a number, check it against nhs.uk first.

export interface HelpLine {
  name: string;
  what: string;
  action: string;
  href: string;
}

export const URGENT_HELP: HelpLine[] = [
  {
    name: 'NHS 111, option 2',
    what: 'Urgent mental health help in England, any time. Trained mental health staff.',
    action: 'Call 111',
    href: 'tel:111',
  },
  {
    name: 'Samaritans',
    what: 'Talk to someone, free, 24 hours. Won’t show on your phone bill.',
    action: 'Call 116 123',
    href: 'tel:116123',
  },
  {
    name: 'Shout',
    what: 'If talking is too much: text, free, 24 hours.',
    action: 'Text SHOUT to 85258',
    href: 'sms:85258?&body=SHOUT',
  },
];

export const EMERGENCY = {
  text: 'In danger right now, or hurt: call 999 or go to A&E.',
  href: 'tel:999',
};

export const TALKING_THERAPIES = {
  name: 'NHS Talking Therapies',
  what: 'Free NHS therapy for low mood and anxiety. You can refer yourself, no GP needed.',
  action: 'Find your local service',
  href: 'https://www.nhs.uk/service-search/mental-health/find-an-nhs-talking-therapies-service',
};
