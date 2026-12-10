// Starter routes for a new voice. Each one is a set of interview questions aimed at one way of
// talking, plus a focus line for profile synthesis and a description for the exported skill
// (Claude picks a skill by its description, so these say when to use the voice).
// Plain data on purpose: adding a route is editing this file, not a migration.

export type Question = { name: string; label: string; question: string };

export type Starter = {
  id: string;
  name: string;
  /** One line on the gallery card. */
  tagline: string;
  /** Finishes "I'll ask you up to five short questions about ..." in the interviewer's opening. */
  topic: string;
  /** Exported skill description: when an AI should use this voice. */
  useWhen: string;
  /** Told to the synthesis step so rules lean toward this setting. Empty for blank. */
  focus: string;
  questions: readonly Question[];
};

export const STARTERS = [
  {
    id: "blank",
    name: "Blank",
    tagline: "General questions about you. Works for anything.",
    topic: "yourself",
    useWhen: "emails, messages and other writing tasks",
    focus: "",
    // The original interview. Names are stored on old interview rows, so never rename them.
    questions: [
      { name: "hometown", label: "Where you're from", question: "Where are you from, and what was it like growing up there?" },
      { name: "childhood_story", label: "A childhood memory", question: "Tell me a story from when you were a kid that you still remember." },
      { name: "explain_something", label: "Something you know well", question: "Pick something you know a lot about, like a hobby, a skill or your work, and explain it to me like I've never heard of it." },
      { name: "disagreement", label: "A time you disagreed", question: "Tell me about a time you disagreed with someone. What did you say to them?" },
      { name: "recommendation", label: "Something you'd recommend", question: "What's something you'd recommend to a friend, and how would you convince them to try it?" },
    ],
  },
  {
    id: "workplace",
    name: "Workplace",
    tagline: "Coworkers, your manager, Slack and standups.",
    topic: "how you talk at work",
    useWhen: "messages to coworkers or a manager: Slack, Teams, work email, status updates",
    focus: "Workplace communication with coworkers and managers: how requests, updates and pushback are phrased, directness and hedging.",
    questions: [
      { name: "work_ask_help", label: "Asking for help", question: "You're stuck on something and need a teammate's help. Say what you'd actually send them." },
      { name: "work_status", label: "A status update", question: "Give me a quick update on something you're working on, the way you'd give it to your manager." },
      { name: "work_pushback", label: "Pushing back", question: "Someone asks you to take on more work and you don't have time. What do you tell them?" },
      { name: "work_explain", label: "Explaining your job", question: "Explain what you do at work to someone who just joined your team." },
      { name: "work_thanks", label: "Thanking someone", question: "A coworker helped you out of a tight spot. How do you thank them?" },
    ],
  },
  {
    id: "outreach",
    name: "Client & outreach",
    tagline: "Cold emails, sales, recruiters, support replies.",
    topic: "how you reach out to people who don't know you yet",
    useWhen: "messages to people outside the user's team: cold outreach, clients, recruiters, customers, follow-ups",
    focus: "Outreach and client communication: first impressions, how the reason for writing is introduced, persuasion, follow-ups.",
    questions: [
      { name: "out_intro", label: "Introducing yourself", question: "You're reaching out to someone you've never met who could help you. How do you open?" },
      { name: "out_pitch", label: "Making the case", question: "Pitch something you believe in, a product, an idea or yourself, in under a minute." },
      { name: "out_followup", label: "Following up", question: "You sent someone a message a week ago and heard nothing. What do you send now?" },
      { name: "out_bad_news", label: "Delivering bad news", question: "You have to tell a client or customer that something is going to be late. How do you say it?" },
      { name: "out_complaint", label: "Handling a complaint", question: "Someone is upset with something you're responsible for. How do you reply?" },
    ],
  },
  {
    id: "formal",
    name: "Formal & official",
    tagline: "Applications, cover letters, institutions, landlords.",
    topic: "how you write when it's official",
    useWhen: "formal writing: applications, cover letters, letters to institutions, landlords or officials",
    focus: "Formal writing to people or institutions with power over an outcome: register, structure, how requests and qualifications are stated.",
    questions: [
      { name: "formal_why_you", label: "Why you", question: "You're applying for something you really want. Tell them why you're the right person." },
      { name: "formal_request", label: "A formal request", question: "You need to ask an office or institution for an exception to a rule. How do you ask?" },
      { name: "formal_problem", label: "Reporting a problem", question: "Something in your home is broken and your landlord hasn't fixed it. What do you write to them?" },
      { name: "formal_experience", label: "Your background", question: "Walk me through your background as if you were in an interview." },
      { name: "formal_decline", label: "Declining politely", question: "You were offered something, a job or a spot, and you have to turn it down. How do you put it?" },
    ],
  },
  {
    id: "technical",
    name: "Technical",
    tagline: "Docs, PR descriptions, code review, bug reports.",
    topic: "how you explain technical things",
    useWhen: "technical writing: documentation, pull request descriptions, code review comments, bug reports, explaining technical topics",
    focus: "Technical writing: how problems, causes and fixes are explained, precision, how feedback in reviews is phrased.",
    questions: [
      { name: "tech_bug", label: "Explaining a bug", question: "Describe a bug or problem you tracked down, and how you figured out what was wrong." },
      { name: "tech_non_tech", label: "To a non-expert", question: "Explain something technical you know well to someone who doesn't work in your field." },
      { name: "tech_review", label: "Giving feedback", question: "A colleague's work has a real problem. How do you tell them in a review?" },
      { name: "tech_decision", label: "A tradeoff", question: "Tell me about a technical choice between two options. Which did you pick and why?" },
      { name: "tech_howto", label: "Step by step", question: "Walk me through how to set up or do something you know, step by step." },
    ],
  },
  {
    id: "public",
    name: "Public & creator",
    tagline: "LinkedIn, X, blog posts, newsletters.",
    topic: "how you talk to an audience",
    useWhen: "public posts for an audience: LinkedIn, X, blog posts, newsletters, announcements",
    focus: "Writing for a public audience: hooks, how opinions and announcements are framed, length and formatting of posts.",
    questions: [
      { name: "pub_announce", label: "An announcement", question: "You just finished something you're proud of. How do you tell people about it?" },
      { name: "pub_opinion", label: "An opinion", question: "What's an opinion you hold about your field or a hobby that not everyone agrees with? Make your case." },
      { name: "pub_lesson", label: "A lesson learned", question: "Share something you learned the hard way, the way you'd post it." },
      { name: "pub_recommend", label: "A recommendation", question: "Recommend a book, tool, show or place to your followers." },
      { name: "pub_never", label: "What you'd never post", question: "What kind of posts make you cringe, and what do you do differently?" },
    ],
  },
  {
    id: "casual",
    name: "Friends & casual",
    tagline: "Group chats, texting, banter.",
    topic: "how you talk with friends",
    useWhen: "casual messages to friends: texts, group chats, DMs, making plans",
    focus: "Casual texting with friends: slang, emoji, abbreviations, humor, message length and punctuation.",
    questions: [
      { name: "cas_plans", label: "Making plans", question: "You want to get your friends together this weekend. What do you text the group?" },
      { name: "cas_good_news", label: "Good news", question: "A friend just told you some great news. How do you react?" },
      { name: "cas_story", label: "Telling a story", question: "Tell me about something funny or weird that happened to you recently, like you'd tell a friend." },
      { name: "cas_cancel", label: "Bailing on plans", question: "You have to cancel on a friend at the last minute. What do you say?" },
      { name: "cas_recommend", label: "Hyping something", question: "Convince a friend to watch, try or listen to something you love." },
    ],
  },
  {
    id: "family",
    name: "Family & close",
    tagline: "Parents, siblings, your partner, closest friends.",
    topic: "how you talk with the people closest to you",
    useWhen: "messages to family and the user's closest people: parents, siblings, partner, close friends",
    focus: "Warm, close communication with family: affection, check-ins, inside references, how care and reassurance are expressed.",
    questions: [
      { name: "fam_checkin", label: "Checking in", question: "You haven't talked to someone in your family for a while. How do you check in?" },
      { name: "fam_update", label: "Sharing your news", question: "Tell a family member what's been going on in your life lately." },
      { name: "fam_tradition", label: "A family tradition", question: "Tell me about a tradition or habit your family has." },
      { name: "fam_reassure", label: "Reassuring someone", question: "Someone close to you is worried about something. What do you say to them?" },
      { name: "fam_celebrate", label: "Celebrating", question: "It's someone close to you's birthday. What do you write to them?" },
    ],
  },
  {
    id: "hard",
    name: "Hard conversations",
    tagline: "Apologies, saying no, conflict, condolences.",
    topic: "how you handle hard conversations",
    useWhen: "difficult messages: apologies, saying no, disagreeing, setting boundaries, condolences",
    focus: "Difficult conversations: how apologies, refusals, disagreement and sympathy are phrased, directness versus softening.",
    questions: [
      { name: "hard_apology", label: "Apologizing", question: "You made a real mistake that affected someone. How do you apologize?" },
      { name: "hard_no", label: "Saying no", question: "Someone asks you for a favor you don't want to do. How do you say no without burning the bridge?" },
      { name: "hard_disagree", label: "Disagreeing", question: "Someone you respect says something you think is wrong. What do you tell them?" },
      { name: "hard_boundary", label: "Setting a boundary", question: "Someone keeps doing something that bothers you. How do you bring it up?" },
      { name: "hard_sympathy", label: "Offering support", question: "Someone you know is going through a hard time. What do you write to them?" },
    ],
  },
] as const satisfies readonly Starter[];

export type StarterId = (typeof STARTERS)[number]["id"];

export const STARTER_IDS = STARTERS.map((s) => s.id) as [StarterId, ...StarterId[]];

/** Unknown ids (a route removed later) fall back to blank, so old voices keep working. */
export function getStarter(id: string): Starter {
  return STARTERS.find((s) => s.id === id) ?? STARTERS[0];
}
