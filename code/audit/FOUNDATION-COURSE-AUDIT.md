# LUXA Foundation level — content audit

## Current source inventory

The original source export contained 11 Foundation activities. The owner-approved implementation now preserves those 11 and adds 13 authored activities, bringing the working source to 24 Foundation activities in `content/learn_content.json` and 24 matching rows in `content/learn_path.json`.

1. The Alphabet A–M
2. The Alphabet N–Z
3. Capital and Small Letters
4. Numbers 0–10
5. Numbers 11–100
6. Days of the Week
7. Months and Seasons
8. Telling the Time
9. Greetings and Introductions
10. Classroom Instructions
11. Grammar Terms: A1

The learning engine already recognises `Foundation` as the first level, before A1, and the placement flow can recommend it. The roadmap now displays the server-provided level ladder, including Foundation, rather than a hard-coded A1–C1 list.

### New activities added in the working copy

12. Short Vowel Sounds
13. Simple CVC Words
14. Common Letter Teams
15. Subject Pronouns
16. The Verb Be: Am, Is, Are
17. Be: Negatives and Questions
18. A, An and Plurals
19. Colors and Simple Adjectives
20. Family and People
21. Classroom and Home Objects
22. Everyday Action Verbs
23. Basic Question Words
24. Build Your First Sentences

The new lessons are arranged in six small units (Units 11–16), with prerequisites. The original optional grammar-reference lesson remains optional. Unit-test question pools now exclude optional lessons so an optional reference item cannot unexpectedly appear in a required unit test. Authored questions expose an Arabic support line to Arabic-language learners.

## Quality gaps to address before calling Foundation complete

The current 11 lessons are a useful start, but the level is too small for a learner with no prior English. It needs short, scaffolded lessons in:

- letter sounds, phonemic awareness, short and long vowels, and common consonant combinations;
- simple sound-to-spelling patterns and very short CVC words;
- core classroom, family, food, home, and everyday-object vocabulary;
- subject pronouns and the verb *to be* in affirmative, negative, and question forms;
- basic sentence order, a/an, singular/plural nouns, and demonstratives;
- essential question words and short answers;
- everyday greetings, introductions, requests, and survival phrases;
- slow listening dialogues with replay and comprehension checks;
- guided copying, spelling, and short sentence production.

## Recommended Foundation structure

Review and refine the current 24 micro-lessons, then consider expanding toward 28–30 if diagnostic testing shows remaining gaps, grouped into short units. Each lesson should take about 5–10 minutes and include a concise explanation, model audio where available, guided practice, one retrieval activity, and a short mastery check. This is a refinement target; the 13 new activities are authored in the working copy but still require database and learner testing.

Do not delete or rewrite the existing 11 activities without comparing their IDs, prerequisites, progress references, and source payloads. New activities must be added to both the content export and the ordered path, then restored through a reviewed migration and covered by database tests.

## 90-day path constraint

Foundation must be included in the diagnostic and in the learner's personal schedule. A 90-day B2 target must remain adaptive: the site should show expected daily effort and measure reading, listening, writing, and speaking separately. It must not promise that every learner will reach B2 regardless of starting level or study time.
