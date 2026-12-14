# Copy and UI standard

The experience should be extremely simple. Be critical about every word and element added to the interface; when in doubt, leave it out.

- **Just the label.** A control or tag says what it is and stops: "Prototype", not "Prototype · no sign-in, saved in this browser".
- **One description, once.** Never put two descriptions of the same thing next to each other (a heading plus a subtitle that restates it, a card title plus a blurb plus a call to action).
- **No titles for the self-explanatory.** Don't label a section, panel or page whose content already says what it is ("Preview" over a preview, "Your stories" above your name, a count of picks).
- **No tooltips on buttons that show their label.** `title` only on icon-only controls, and then only if `aria-label` isn't enough.
- **Go easy on "your".** "Profile", "Stories", "Comment", not "Your profile", "Your stories", "Your comment".
- **No instructions or reassurance in the UI.** Hints like "Click sentences to pick them…", "Nothing is published until you approve it" and "Others only see the count" go. If the interaction needs explaining, fix the interaction.
- **Short empty states.** "Nothing yet." is enough. Don't explain how to fill it.
- **Placeholders are examples, not instructions:** "e.g. Interview prep", not "Name it, e.g. Interview prep".
