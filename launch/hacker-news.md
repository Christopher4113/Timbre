# Show HN launch: Timbre

## Links

- Live app: https://www.timbreai.net
- Repo (public): https://github.com/Christopher4113/Timbre
- Submit page: https://news.ycombinator.com/submit
- Show HN rules (read before posting): https://news.ycombinator.com/showhn.html

## What to submit

**Title** (80 char max, no emoji, no hype words):

```
Show HN: Timbre – Make your AI agents sound like you
```

Alternatives:

```
Show HN: Timbre – Teach Claude and ChatGPT to write like you
Show HN: Timbre – A SKILL.md that makes Claude write like you
```

**URL:** `https://www.timbreai.net`

**Text:** leave empty. Post your own version of the outline below as the first comment right after submitting.

## First comment (post within a minute of submitting)

This is an outline, not text to paste. HN's guidelines ask people not to post AI-generated or AI-edited comments, so write it in your own words. The backstory in the first paragraph is a placeholder: replace it with your real reason.

```
Hi HN, Timbre makes your AI agents sound more like you. I built it because every AI draft I got sounded like the same polite stranger. Pasting "write like me" prompts never stuck, and I couldn't see what the model thought my style was.

How it works:

- A voice agent (ElevenLabs) asks up to five everyday questions: introduce yourself, explain something, disagree, tell a story. Talking is less guarded than writing, so it catches how you open, explain and push back. The recording is discarded; only the transcript is kept.
- You paste 3-10 things you actually wrote, tagged by context (outreach, casual, technical).
- A background job extracts patterns from speech and writing separately, then synthesizes them into a profile. Every rule has to quote your own words as evidence, with a confidence level. You can keep, edit or delete each one, and edits create a new version.
- Export as a SKILL.md for Claude or a custom-instructions block for ChatGPT.

The part I care most about: a blind playground. You give it a real task, it writes two drafts (one with your profile, one without) in random order, and you pick one and say whether you'd send it as-is. That's how I'm checking whether this works for people other than me.

Stack: Next.js 16, Postgres on Neon with Drizzle, Better Auth, Vercel AI SDK with Claude, Inngest for the build job, Langfuse for tracing. The code is on GitHub: https://github.com/Christopher4113/Timbre

If you want to see the output before signing up, here's a real profile the pipeline built for a made-up person, with the SKILL.md it exports: https://www.timbreai.net/sample

It's free while I test. Sign-up is needed to build your own because the profile is tied to your account. You can delete your transcripts, samples or whole account from settings at any time.

I'd love feedback on two things: does the profile read like you, and in the blind test, which draft did you pick?
```

## Before you post (checklist)

1. **Sign-up barrier.** HN asks that Show HN projects be easy to try, ideally without sign-up. Timbre needs an account. Reduce the hit:
   - Mention the GitHub repo in the first comment (done above).
   - Done: `/sample` shows a real profile built for a fictional person, with its `SKILL.md` and ChatGPT block, no sign-up. Linked from the landing nav and hero, and from the first comment. Deploy it before posting.
2. **Cost caps.** A front-page post can bring thousands of sign-ups in a few hours. Each interview costs ElevenLabs minutes and each build costs Claude tokens.
   - Set spend limits in ElevenLabs, Anthropic, Neon and Inngest dashboards.
   - Decide what happens at the cap (waitlist message beats a 500 error).
3. **Email.** Check Resend's daily send limit covers a spike in verification emails, or Google/GitHub sign-in carries the load.
4. **Smoke test production** end to end once on the day: sign up, interview, samples, build, review, export.
5. **Admin metrics.** Make sure your email is in `ADMIN_EMAILS` so `/admin/metrics` works during the launch.
6. **README screenshots.** Many HN readers click the GitHub link first. Add 2-3 screenshots near the top of the README (see Screenshots below).

## When to post

- Tuesday to Thursday, 8-10am US Eastern (5-7am Pacific).
- Block 4-6 hours after posting to answer every comment. Reply speed and tone matter more than the title.

## How to post (steps)

1. Log in to news.ycombinator.com. An account with some history and karma is better than a brand-new one; new accounts show a green name and get more scrutiny.
2. Open https://news.ycombinator.com/submit.
3. Paste the title, paste the URL, leave text empty, submit.
4. Open your post and add your own first comment, based on the outline above.
5. Share the link with friends only as "here's my launch", never "please upvote". HN detects vote rings and buries the post.
6. Don't delete and resubmit if it doesn't take off. If it gets little traction, you can email hn@ycombinator.com and ask about the second-chance pool, or repost after a few weeks with real changes.

## Replying to comments

- Thank people, answer the question directly, admit limits.
- Expect these questions and have answers ready:
  - **Privacy:** what goes to which provider, retention, deletion. (Recording discarded; transcript and samples go to the model provider; deletion includes ElevenLabs and Langfuse copies.)
  - **"Why not just paste my writing into a prompt?"** Evidence-backed, editable rules; the speech signal; the blind test numbers.
  - **Results:** share early blind-test win rate and send-as-is rate from `/admin/metrics` once you have a few testers.
  - **Business model:** free while testing; say honestly what you're unsure about.
- Never argue. Disagreement gets a calm, factual reply or none.

## Screenshots

HN posts don't show images. Screenshots are for the README, the landing page and other platforms (Product Hunt, Reddit, X).

Captured (in `launch/screenshots/`):

- `01-landing-hero.png`: landing hero, 1440x900 at 2x.
- `02-landing-full.png`: full landing page.
- `03-sample-profile.png`: full `/sample` page (taken locally).

Still needed (require your signed-in account, take them yourself):

- Review screen: a rule with its quoted evidence and confidence.
- Blind playground: the two drafts side by side.
- Export screen: the generated `SKILL.md`.
- Optional: 30-60 second screen recording of the whole flow, as a GIF in the README.

Before sharing in-app screenshots, check them for your email, personal writing samples or other private text.
