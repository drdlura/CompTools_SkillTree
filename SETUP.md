# EGN 1041C Skill Tree: hosting and setup guide

The site is a set of static files (HTML, CSS, JavaScript) plus a small database for accounts and progress. You need two free services:

1. **A web host** for the files, such as GitHub Pages.
2. **Supabase** for student logins and the progress database.

You then embed the site in a Canvas page. Until you finish setup, the site runs in **demo mode**: open `index.html` in a browser and sign in as `student@demo` or `instructor@demo` (password `demo`). Demo data stays in that one browser.

---

## Which hosting option to pick

| Option | Cost | Effort | Works inside Canvas | Notes |
| --- | --- | --- | --- | --- |
| **GitHub Pages + Supabase (recommended)** | Free | About 1 hour once | Yes (HTTPS) | Free GitHub accounts publish Pages only from public repositories. The code is public, but student data lives in Supabase, not in the repository. |
| University web hosting or IT-managed server + Supabase | Usually free | Depends on IT | Yes | Ask IT first. This is the best route if your school requires approval for tools that store student records. |
| Home PC | Free | High | Only with HTTPS and a domain | Canvas embeds only HTTPS sites. You would need port forwarding or a tunnel, a certificate and a machine that's always on. Not recommended for student records. |

**Student privacy (FERPA).** Progress records tied to student names are education records. Check with your department or IT whether a third-party service like Supabase needs approval. To reduce what is stored, the site keeps only name, email, Canvas login, section, skill levels and check-quiz scores.

---

## Step 1: Create the database (Supabase, about 20 minutes)

1. Create a free account at [supabase.com](https://supabase.com) and click **New project**. Pick a region near you and save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and click **Run**. This creates the tables, the security rules and the class-code check.
   Then open a second new query, paste the whole of **`question-bank.sql`** and click **Run**. That file holds the Level 1 question bank (20 to 97 questions per module, with answers and short explanations). It is kept **out of the GitHub repository** on purpose (it's in the private project files), so students can't read the answers from the website. Each time a student starts a check, Supabase picks 10 questions at random, spread evenly across the module's lessons, and shuffles the options; it grades the answers, and 8 of 10 (80%) earns Level 1.
3. Go to **Authentication → Sign In / Providers → Email**:
   - If **you** will create student accounts from the admin page, turn **Confirm email off**. Otherwise new accounts can't sign in until they click an email link.
   - If students will sign up themselves, you can leave it on.
   **Keep "Allow new users to sign up" turned on.** Turning it off would also block the accounts you create from the admin page. Step 3b below limits sign-ups to your class instead.
4. Go to **Authentication → URL Configuration** and set **Site URL** to your site's address from Step 2 (for example `https://yourname.github.io/CompTools_SkillTree/`). Password-reset emails link there.
5. Go to **Project Settings → API** (or **Data API**). Copy the **Project URL** and the **anon public** key.
6. Open `js/config.js` and paste them in:

   ```js
   SUPABASE_URL: "https://abcd1234.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```

   The anon key is meant to be public. The row-level security rules in `schema.sql` stop students from seeing each other's data or giving themselves levels above Level 1.

**Free-plan limits to know.** As of December 2026, the Supabase Free plan allows 2 active projects, 50,000 monthly active users and a 500 MB database per project ([pricing](https://supabase.com/pricing)). Free projects with low activity over 7 days are **paused**. You get an email warning, and you can resume the project from the dashboard with its data intact within a year ([pausing docs](https://supabase.com/docs/guides/platform/free-project-pausing)). During the semester, student use keeps it active. Over breaks, open the site once a week or resume it before classes start. The Pro plan (from $25/month) never pauses.

## Step 2: Publish the site (GitHub Pages, about 15 minutes)

1. Create a free account at [github.com](https://github.com) and create a **new public repository**, for example `CompTools_SkillTree`.
2. Click **Add file → Upload files**, then drag in everything from this folder (`index.html`, `admin.html`, `css/`, `js/`, `supabase/`, this guide). Click **Commit changes**.
3. Go to **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
4. After a minute or two the page shows your address, such as `https://yourname.github.io/CompTools_SkillTree/`. Open it to check.

GitHub Pages sites can be up to 1 GB with a soft bandwidth limit of 100 GB per month, which is far more than a class needs ([limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)).

**To update content later**, edit `js/skills.js` on GitHub (click the file, then the pencil icon) and commit. The site updates in a minute or two.

**Changing a Level 1 check question.** The full bank lives in the private project files under `skill-tree-private/question-bank/` (one text file each for Excel, Data Science and MATLAB). Each block starts with a `## X1 E1` line: the module, then the lesson. Each question is a `Q:` line, the correct option starts with `*`, wrong options start with `-`, and `W:` is the explanation students see if they miss it. After editing, ask Claude to rebuild `question-bank.sql` (or run `python3 tools/build_question_bank.py <question-bank folder> > question-bank.sql`), then paste it into the Supabase SQL Editor and click **Run**. Rerunning it replaces the bank and does not touch students' levels or scores. You can also fix a single question directly in Supabase **Table Editor → check_questions**. The few questions under `check:` in `js/skills.js` are only samples for the offline demo.

## Step 3: Make yourself the instructor (5 minutes)

1. Open your site, choose **Create account**, and sign up with your own email. Use any class code for now. It will say the code wasn't recognized, which is fine.
2. In Supabase **SQL Editor**, run this with your email:

   ```sql
   update public.profiles set role = 'instructor', enrolled = true where email = 'you@school.edu';
   ```

3. Open `admin.html` on your site and sign in. You should see the instructor dashboard.
4. On **Roster and accounts**, set a **class code** (for example `EGN1041-SP27`) and click **Save code**.

## Step 3b: Allow sign-ups only from your class (2 minutes)

`schema.sql` includes a sign-up check, `hook_before_user_created`. Turn it on in Supabase under **Authentication → Auth Hooks → Add hook → Before User Created**. Choose **Postgres**, schema **public**, function **hook_before_user_created**, and click **Create hook**. It's available on the Free plan ([docs](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)).

After that, a new account is accepted only if one of these is true:
- No instructor exists yet. This lets you create your own first account.
- You added the email from the admin page. **Create accounts** does this automatically.
- The student typed the correct class code on the **Create account** form. The default code, `CHANGE-ME`, never works, so set a real code first.

Anyone else gets "Sign-up is only open to students in this class." Accounts you add by hand in the Supabase dashboard (**Authentication → Users → Add user**) are checked too, so add those emails to the **allowed_emails** table first, or use the admin page instead.

## Step 4: Add students (choose one)

- **You create the accounts:** On **Roster and accounts**, paste one line per student, `Full name, email` (optionally `, Canvas login, section`), and click **Create accounts**. A CSV of temporary passwords downloads. Share each password privately. Students can change it with **Forgot password**. Accounts are created about one per second to stay under Supabase's sign-up rate limits.
- **Students create their own:** Give them the site link and the class code. They choose **Create account** and enter the code.

For grade matching, set each student's **Canvas login** on the roster to their **SIS Login ID** exactly as it appears in your Canvas gradebook export. Email also works if that's what your export shows.

## Step 5: Embed it in Canvas (5 minutes)

Canvas embeds only HTTPS pages, which GitHub Pages provides ([how to embed an iframe in Canvas](https://helpdesk.fau.edu/TDClient/2061/Portal/KB/Article/158348/Embed-an-Iframe-in-Canvas)).

1. In your course, create a **Page** (for example "Skill Tree") and click **Edit**.
2. Switch to the **HTML Editor** (the `</>` button) and paste:

   ```html
   <p><a href="https://yourname.github.io/CompTools_SkillTree/" target="_blank" rel="noopener">Open the skill tree in a new tab</a></p>
   <iframe src="https://yourname.github.io/CompTools_SkillTree/" width="100%" height="900" style="border:0;" title="EGN 1041C Skill Tree"></iframe>
   ```

3. Save, then add the page to your **Modules** and, if you like, to the course navigation.

**Link to one module** from any Canvas page by adding `#` and the module ID, for example `.../CompTools_SkillTree/#X3` opens Tables and Lookups. Old links to the 50-skill tree such as `#E11` still work: they open the module that now holds that lesson.

**If a student's login won't stay signed in inside Canvas**, their browser is blocking storage for embedded sites (common in Safari or with strict privacy settings). The **Open in new tab** link always works, and the site also shows that button when it is embedded.

## Step 6: Grades into Canvas

On the admin page, **Grades and Canvas**:

1. Set the grading rule: points per level (default Learn 1, Practice 2, Master 1), the two totals (Learn & Mastery, Practice; default 48 each), and what each Canvas assignment is worth.
2. In Canvas, **Grades → Export → Export Entire Gradebook**. Load that CSV on the admin page.
3. Click **Download Canvas import file**, then in Canvas **Grades → Import** that file. The first time, choose **A new assignment** for each of the two Skill Tree columns (Learn & Mastery, Practice) and enter its points. After that, match them to the existing columns. Put each in its own 20% assignment group. Canvas's required columns and import steps are in the [Canvas guide](https://community.canvaslms.com/docs/DOC-12786). Canvas can't create a new assignment from an import when multiple grading periods are on. In that case, create the two Skill Tree assignments in Canvas first and export again.

Every other week is plenty: levels change only inside the skill tree, so Canvas just needs the latest two scores.

## Updating from the 50-skill tree to the 24 modules (December 2026)

The tree was consolidated from 50 skills to 24 modules so it fits 28 class meetings. If your Supabase database was set up with the 50-skill version, update it once, in this order, in **SQL Editor**:

1. Run **`supabase/migrate-24-modules.sql`**. It adds the lesson column, installs the balanced question draw, backs up all progress to a table called `progress_backup_50`, and carries each student's levels over to the new modules (the lowest level across the old skills that merged).
2. Run the new **`question-bank.sql`** from the private project files. It replaces the whole bank.
3. Merge the pull request so the site shows the new tree.

**Reverting.** The 50-skill site is saved as commit `a465fa4` in the git history (the last commit before this change) and as a zip in the project files (`skill-tree-backup-50-skills/`), together with the original question bank. To go back: restore the site files from that commit (or the zip), run the backup's `question-bank.sql` as it is (the new lesson column fills in by itself, and the balanced draw then behaves like the old random draw), and copy the old levels back with `insert into public.progress select * from public.progress_backup_50 on conflict (user_id, skill_id) do nothing;`.

## Practice reports, grading queue and mastery tests (December 2026)

Each module now has three levels: **Learn** (lessons + 10-question check, 8 of 10, 1 point), **Practice** (a one-page PDF report on an engineering problem with the student's own data, approved by staff, 2 points) and **Master** (a harder 10-question test, one question at a time, 9 of 10, opens once the practice has been approved, 1 point). Run these once, in this order, in **Supabase > SQL Editor**:

1. If you haven't yet: the 24-module update above (`migrate-24-modules.sql`, then the private `question-bank.sql`).
2. Run **`supabase/practice-mastery.sql`**. It adds the TA role, the practice and feedback tables, the mastery tables and functions, the grade setting, and a private storage bucket called `practice` for the PDFs (5 MB each, PDF only). Check that **Storage** now lists a bucket named `practice`.
3. Run **`mastery-bank.sql`** from the private project files (`skill-tree-private/`). It loads the harder questions (303, 12 to 17 per module). Never put it in the repository.
4. Merge the pull request.
5. Add your TA or co-instructor: they create an account (class code, or the Roster tab), then on **Roster and accounts > Teaching assistants** enter their email and choose TA or Instructor.
6. Try it with a test student account: pass a check, download the practice data, upload any PDF, review it in the **Grading queue**, then take the mastery test.

**Grading queue.** Admin page, first tab. Pick a report: the PDF shows on the left; on the right are the student's own data, the expected answers, their AI-use statement and the PDF's file details. Click any number of feedback buttons (each module has its own list; "Great Work!" is shared). A typed comment is saved as a new button. **Approve** awards Level 2 (with "Great Work!" if you picked nothing). **Return for redo** needs at least one comment. The next report opens by itself.

**Grade.** Grades and Canvas tab: points per level (1, 2, 1) and two totals, "Learn & Mastery out of" and "Practice out of" (default 48 each = 24 modules × 2; lower them if you want a cushion). The Canvas import file carries two columns, "Skill Tree: Learn & Mastery" and "Skill Tree: Practice". In Canvas, make one assignment for each and put each in its own 20% assignment group.

**Storage.** The free Supabase plan includes 1 GB of file storage, which is roughly 1,000 to 3,000 small PDFs. Watch **Settings > Usage**. If you get close, the Pro plan ($25/month) includes 100 GB ([Supabase pricing](https://supabase.com/pricing)). Free projects also pause after a week with no activity, which won't happen during the semester.

**Practice content** is in `js/practice.js`: the scenario, tasks, questions, AI guidance and a small generator per module that builds each student's data from their account id. Changing a generator changes every student's numbers, so finish edits before students start a module.

---

## Pacing: behind, on track or ahead (December 2026)

Nothing to set up and nothing to maintain. `js/calendar.js` holds each module's dates from the Spring 2027 schedule
(opens, class day, Learn + Practice target Sunday, Mastery target, block hard deadline). `js/pace.js` compares them
with each student's own progress in their browser and shows:

- a pacing card at the top of the dashboard (Behind / On track / Ahead, bars of done vs. due by today, and lists of
  overdue, due-soon and waiting-for-review work), plus a pill in the top bar;
- a red **!** (overdue) or yellow **DUE** (due within a week) badge on tree nodes;
- the module's dates and the state of each step under its title;
- a Pace column and a "Behind schedule" count on the instructor's Class overview.

A practice report that is waiting for review counts as on time, and Mastery is never "behind" while its practice
waits. A late approval gives at least a week for Mastery, up to the block's hard deadline (Sun Mar 21 / Sun Apr 25).
To move a date, edit `js/calendar.js` and push. To preview another day, add `?today=2027-02-03` to the address
(display only).

## What's in this folder

| File | What it does |
| --- | --- |
| `index.html` | Student skill tree |
| `admin.html` | Instructor dashboard |
| `js/skills.js` | **The 24 modules**: lessons, prerequisites, bridges, Canvas mapping, class meeting, sample Level 1 questions for the demo (the real bank is in Supabase), placeholders |
| `js/lessons.js` | Text of each lesson inside a module (the 50 skills of the original tree) |
| `js/media.js` | Videos, Try-it activities and extra practice for each lesson (all optional for students) |
| `js/practice.js` | **Level 2 practice problems**: scenario, tasks, questions, AI guidance and the per-student data generator for each module; also the AI-use note shown on every module page |
| `js/calendar.js` | **Course calendar** dates for each module (pacing). Edit here to move a date |
| `js/sources.js` | Bibliography. Every resource link points to an entry here |
| `js/config.js` | Supabase URL and key, course name |
| `js/tree.js`, `js/pace.js`, `js/ui.js`, `js/app.js`, `js/admin.js`, `js/grading.js`, `js/backend.js` | Site code |
| `css/style.css` | Look and feel |
| `supabase/schema.sql` | Database tables and security rules |
| `supabase/migrate-24-modules.sql` | One-time update of an existing database from the 50-skill tree to the 24 modules |
| `supabase/practice-mastery.sql` | Practice reports, grading queue, mastery tests, TA role and PDF storage |

**Adding or swapping a lesson video:** in `js/media.js`, find the lesson (for example `E7`) and change the YouTube id in its `watch` list. The first video of each lesson is the core one; the rest show under "Go deeper".

**Later upgrade (optional):** your Canvas administrator can install the site as an LTI 1.3 tool. That would give single sign-on with Canvas accounts and direct grade passback instead of CSV import. It requires IT involvement and server-side code, so it's a good phase-two project once the content is settled.
