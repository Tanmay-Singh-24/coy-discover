# Part A: Using Coy, and two features I'd add

## What I went through

- **Phone OTP login.** Sign-in is just a phone number and a code. There's no profile to fill in, only a first name.
- **Adding a crush.** Home shows *Your crushes 0/3*. The form asks for a private label ("Riya from 3rd floor", visible only to you) plus a phone number, an email, or both. It says *"Don't worry, they will not know it's you."* Each crush takes one slot, and the site and FAQ say adding is final.
- **Email verification.** Profile → Email → *Add*. You enter an address, Coy sends a code, and once verified, people who only have your email can find you.
- **Invite link.** Profile shows a personal link (`app.getcoy.com/i/<code>`). The same code appears on the slots screen. When 3 invited friends join *and* add a crush, you get a free slot.
- **Extra slots** (looked, didn't buy). Launch pricing is +1 for ₹49, +3 for ₹129 and +5 for ₹199, paid once via Cashfree. The +3 pack is preselected even though +5 has the "Best value" badge.
- **Chats.** Filters are *All / Matches / Admirers / Crushes*. The walkthrough shows that you can leave an anonymous note for someone you added and chat turn by turn ("they can't write again until you reply"). Names appear only after a mutual add. On a match, both people find out at the same moment and can say hi in Coy or on WhatsApp.

The privacy rules are stated plainly. Coy never shows who added you or any count that could give it away. Adding is final, so nobody can test names one by one. A crush gets at most 3 heads-up messages, at most once a week and never at night. Lists are stored as keyed hashes. Both suggestions below are designed to keep every one of these rules.

---

## Feature 1: Add a crush by Instagram handle

**What.** A third way to add someone, alongside phone and email. Users verify their own handle once, for example by DMing a one-time code to Coy's Instagram account, and the handle is then matched the same way numbers and emails are: as a keyed hash, never shown to anyone.

**Why it's needed.**
- Coy only works if you can identify your crush, and today that means having their phone number or email. For the people Coy is for (college students with a crush on someone they *know of*), the identifier they usually have is an Instagram handle, not a number. Coy's own example, "Riya from 3rd floor", describes exactly the kind of person whose number you probably don't have.
- Asking someone for their number is itself a signal of interest, which is exactly what a shy user is trying to avoid. So the people who most need Coy are often the ones who can't fill in the form, and the main action fails before it starts.
- Email partly covers this (college emails are often guessable), but most students don't think of a classmate by their email address.

**How it keeps the promise.** A handle behaves like any other identifier. It's hashed, adding is still final, and nothing is shown to the crush until it's mutual. Verifying your handle is opt-in: it only makes you *findable*, the same way adding your email does today.

**Trade-off.** Instagram doesn't let a business account message someone first, so a handle-only crush can't get the SMS-style heads-up. They match only once they're on Coy with a verified handle. I'd say this clearly in the form ("They'll find out when they join Coy"). It's still better than the current outcome, where the user can't add them at all, and every user who verifies a handle makes the handle network more useful.

**How I'd measure it.** The share of *Add a crush* forms opened but abandoned (to check whether "don't have their number" is the main drop-off), handle verifications per new user, and matches involving a handle.

---

## Feature 2: Get a slot back from a crush who never joins, without breaking "adding is final"

**What.** Once a crush has received all 3 heads-ups and some fixed time has passed (say 60 days after the add), the user can *rest* that crush. The slot comes back to their list, but the crush stays in the matcher: if that person ever adds the user, it's still an instant match. Nothing is deleted.

**Why it's needed.**
- Each person gets 3 free slots, adding is final, and some crushes will never join. Their heads-ups stop after 3 messages, and the slot stays occupied forever with no chance of a result. A free user who adds 3 people who don't join has nothing left to do. Chats stays at "No chats yet", and the only next step is paying. That's the point where people uninstall.
- For paying users it feels unfair: a ₹49 slot can be used up by someone who isn't on Coy and never will be.
- Users who know a slot isn't wasted forever are more likely to add someone at all. The finality that protects people also makes every add feel risky.

**How it keeps the promise.** This is the hard part. A naive "remove crush" would allow add → wait → remove probing, which the FAQ explicitly rules out. Two constraints prevent that:
1. **Resting depends only on time, never on the crush's state.** It's offered the same way whether or not the crush joined, opened the message, or tapped "stop messages". If it depended on their state, the button appearing would tell you something about them.
2. **Nothing is removed from the matcher**, so resting can't be used to undo a like or test a name. It frees capacity without taking anything back.

**Trade-off.** It could slightly reduce slot sales, and with no limit it would weaken the "only 3 people" scarcity that makes each add mean something. Limits like one rest every 60 days, or resting only paid slots, keep it scarce. I'd A/B test it on 7-day and 30-day retention of free users, since slot purchases already come from users who stayed.

**How I'd measure it.** Retention of users whose 3 slots are all full with no match, adds per user after a rest, and how many matches come from rested crushes. That last number is how often "nothing is deleted" pays off.
