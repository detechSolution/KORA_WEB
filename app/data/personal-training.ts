import { IMAGES } from "~/utils/images";

export const PERSONAL_TRAINING_WHATSAPP_NUMBER = "";

export function buildPersonalTrainingWhatsAppUrl(message: string): string {
  const encodedMessage = encodeURIComponent(message);
  if (PERSONAL_TRAINING_WHATSAPP_NUMBER) {
    return `https://wa.me/${PERSONAL_TRAINING_WHATSAPP_NUMBER}?text=${encodedMessage}`;
  }
  return `https://wa.me/?text=${encodedMessage}`;
}

export const COACH_FOCUSES = [
  "All",
  "Strength & Conditioning",
  "Calisthenics & Mobility",
  "Yoga & Breathwork",
  "Rehab-Informed Coaching",
] as const;

export type CoachFocus = (typeof COACH_FOCUSES)[number];

export type CoachProfile = {
  id: string;
  name: string;
  primarySpecialty: string;
  focuses: Exclude<CoachFocus, "All">[];
  photo: string;
  experience: string;
  credential: string;
  specialties: string[];
  bio: string;
  startingRate: string;
};

const DEFAULT_COACH_BIO
  = "Known for composed, technical precision and sustainable strength that supports life well beyond the floor.";
const DEFAULT_COACH_PHOTO = IMAGES.BLACK_LOGO;

export const COACHES: CoachProfile[] = [
  {
    id: "coach-1",
    name: "KORA Coach 01",
    primarySpecialty: "Strength & Conditioning",
    focuses: ["Strength & Conditioning"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in CSCS / NASM",
    specialties: [
      "Foundational Strength",
      "Athletic Conditioning",
      "Movement Mechanics",
      "Sustainable Progression",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
  {
    id: "coach-2",
    name: "KORA Coach 02",
    primarySpecialty: "Calisthenics & Mobility",
    focuses: ["Calisthenics & Mobility"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in CSCS / NASM",
    specialties: [
      "Bodyweight Mastery",
      "Joint Mobility & Range",
      "Postural Control",
      "Core Integration",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
  {
    id: "coach-3",
    name: "KORA Coach 03",
    primarySpecialty: "Yoga, Breath & Restorative Flow",
    focuses: ["Yoga & Breathwork"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in RYT / Breathwork & Movement",
    specialties: [
      "Vinyasa & Restorative Flow",
      "Guided Breathwork",
      "Nervous System Regulation",
      "Mindful Mobility",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
  {
    id: "coach-4",
    name: "KORA Coach 04",
    primarySpecialty: "Strength & Conditioning",
    focuses: ["Strength & Conditioning", "Rehab-Informed Coaching"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in CSCS / NASM",
    specialties: [
      "Strength & Conditioning",
      "Rehab-Informed Progression",
      "Return-to-Movement Training",
      "Joint-Friendly Load Management",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
  {
    id: "coach-5",
    name: "KORA Coach 05",
    primarySpecialty: "Strength & Conditioning",
    focuses: ["Strength & Conditioning", "Rehab-Informed Coaching"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in CSCS / NASM",
    specialties: [
      "Strength & Conditioning",
      "Endurance & Race Prep",
      "Tempo & Technique Refinement",
      "Recovery-Aligned Programming",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
  {
    id: "coach-6",
    name: "KORA Coach 06",
    primarySpecialty: "Strength & Conditioning",
    focuses: ["Strength & Conditioning"],
    photo: DEFAULT_COACH_PHOTO,
    experience: "6+ years coaching",
    credential: "Certified in CSCS / NASM",
    specialties: [
      "Executive Vitality Coaching",
      "Foundational Strength",
      "Functional Conditioning",
      "Energy & Longevity Habits",
    ],
    bio: DEFAULT_COACH_BIO,
    startingRate: "Session starts from Rs. 2,000",
  },
];

export const COACHING_PILLARS = [
  {
    title: "Unrushed Precision",
    description:
      "Subtle cues in posture, tempo, and breath turn effort into lasting skill.",
  },
  {
    title: "A Living Plan",
    description:
      "Programming evolves with your week, energy, and life—never forcing you into a one-size mold.",
  },
  {
    title: "Integrated by Design",
    description:
      "Every session connects naturally with KORA’s recovery spaces, physiotherapy, spa rituals, and dietician guidance.",
  },
];

export const AUDIENCE_PROFILES = [
  {
    label: "Foundations",
    description:
      "For those stepping into structured movement for the first time and seeking calm, supportive guidance from day one.",
  },
  {
    label: "Executive Rhythm",
    description:
      "For leaders and professionals who want high-intent, restorative training that respects limited time and mental bandwidth.",
  },
  {
    label: "Refinement & Longevity",
    description:
      "For experienced practitioners refining strength, control, mobility, and longevity without chasing exhaustion.",
  },
  {
    label: "Intentional Return",
    description:
      "For anyone easing back after travel, busy seasons, or physical strain—rebuilding trust step by step.",
  },
  {
    label: "Peak & Competitive Prep",
    description:
      "Excellence is forged long before race day. For those aiming to excel, master a discipline, or prepare for a championship, triathlon, or competitive test, we pair disciplined preparation with intelligent recovery so peak effort stays sustainable.",
  },
];

export const PERSONAL_TRAINING_FAQS = [
  {
    label: "Do I have to be a KORA member to book personal training?",
    content:
      "Yes. Personal training at KORA is exclusively available to active KORA members so your one-on-one coaching can seamlessly integrate with the sanctuary’s spaces, recovery environment, and connected care ecosystem.",
  },
  {
    label: "What if I’m not sure which coach is right for me, or want to meet one first?",
    content:
      "You don’t need to decide on your own. You can book a brief conversation with our Head Coach to be matched with the right coach, or schedule a relaxed introductory Free Consultation with a trainer before committing to a session or bundle.",
  },
  {
    label: "What happens in my first personal training session?",
    content:
      "Your opening session focuses on listening, observing how you move naturally, checking comfort and mobility, and establishing a calm starting baseline—rather than rushing you through an intense workout on day one.",
  },
  {
    label: "Do I need to visit a physiotherapist or nutritionist as well?",
    content:
      "Not mandatory if you are healthy and uninjured, though we strongly encourage a holistic approach. If you have an injury, joint sensitivity, or physical limitation, doctor’s clearance and/or physiotherapy clearance from KORA is required before training with our coaches so we keep you safe. Even if you are injury-free, we highly recommend booking a consultation with a physician before starting so your trainer and physiotherapist can align on what is best for your body—and we also encourage connecting with our nutritionist for broader results, since nutrition plays a central role in how well you move, recover, and sustain energy. (Note: Personal trainers guide movement and conditioning progression; clinical assessment and hands-on rehabilitation are handled through physiotherapy.)",
  },
  {
    label: "How does personal training connect with physiotherapy, spa, and nutrition at KORA?",
    content:
      "Rather than working in silos, your coach coordinates alongside KORA’s physiotherapy and rehabilitation care when joint health or movement restrictions are involved, pairs training blocks with recovery spaces and restorative spa bodywork, and aligns your rhythm with our dietician’s nutritional guidance.",
  },
  {
    label: "How long are sessions, and how do bundles work?",
    content:
      "Sessions are structured around 60-minute one-on-one coaching blocks, with single-session and multi-session bundle options (5, 10, and 20 sessions) valid within their respective windows (45–150 days).",
  },
  {
    label: "What is the rescheduling or cancellation policy?",
    content:
      "Plans shift—especially around travel and busy weeks. We ask for 12–24 hours notice to reschedule a session without losing it, so both your time and your coach’s schedule remain respected.",
  },
  {
    label: "Can I share a personal training session or bundle with someone else?",
    content:
      "Personal training packages are designed around one individual’s ongoing progression and baseline, so sessions are non-transferable.",
  },
];
