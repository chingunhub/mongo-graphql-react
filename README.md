# Forge Academy

A hands-on backend course that runs on your own computer. You read a short lesson, write real code in the browser, and real tests grade it right there. There's no account and nothing to deploy.

You'll learn MongoDB with Mongoose, GraphQL with Apollo Server and Apollo Client, and how they connect to React. Then you'll go on to the things that make a big codebase feel big: tenant boundaries, Federation, tRPC and Zod, background queues, and monorepos.

## Who it's for

You know JavaScript, and you've probably built something with Express and a SQL database. MongoDB and GraphQL are new, or they arrived fast and didn't quite stick. It works well alongside a bootcamp, or on its own.

You need basic React for the later Taskforge modules. TypeScript isn't taught here, because better TypeScript courses already exist. The tasks use light type annotations that you can read as you go.

## What you'll build

| Modules | Project | What it is |
| --- | --- | --- |
| 0–13 | **Taskforge** | A project tracker built up task by task with Mongoose, GraphQL, Apollo and React |
| 14–23 | **Relaydesk** | A support desk shared by several organizations, split into real services |
| 24 | **Field guide** | Reading a real open-source codebase, a capstone plugin in its shape, and a seeded incident |
| 25 | **Client portals** | Keep customer identity separate from staff identity and ship the customer side |

You don't have to finish everything. The course has three stages, and stopping after any of them counts:

| Stage | Modules | What it's for |
| --- | --- | --- |
| **1. Backend** | 0–9 | The goal. A complete GraphQL backend |
| **2. Full stack** | 10–13 | A stretch. You write real React and finish the app |
| **3. Real systems** | 14–25 | Take the modules you need, when you need them |

## Try the first ten minutes

1. On Home, press **Resolve TF-12**. Follow one change from the board to MongoDB and back.
2. Open **What happens when you open a board?** Play the request twice, once with each cache setting. Predict which layers the second trip will skip.
3. In **Warm-up**, press **Run** before editing. The starter throws on purpose. Use the **TODO** menu to find your first edit, then run again to compare your board with the target.

Use **Examples** to jump to a demonstration, or **Ctrl/Cmd + K** to find a lesson, example or personal note. **Alt + Page Up/Down** moves between sections. **Full lesson** puts them back together. The reader remembers your place.

## Get started

One pasted line installs everything, including its own Node and MongoDB, and puts an icon on your desktop. It downloads about 860 MB on Windows and 140 MB on a Mac.

On Windows, paste this into PowerShell:

```powershell
irm https://github.com/chingunhub/mongo-graphql-react/releases/latest/download/install.ps1 | iex
```

On a Mac, paste this into Terminal:

```bash
curl -fsSL https://github.com/chingunhub/mongo-graphql-react/releases/latest/download/install.sh | bash
```

The Mac installer opens the course in a browser window. You can close Terminal. To resume later, double-click **Forge Academy** on your Desktop or in your home folder’s **Applications** folder. The icon starts the local server for you. A bookmark only works while that server is running.

**Upgrading from 0.5.2 or earlier on Mac?** If the icon opens a window saying `127.0.0.1 refused to connect`, run the same install command once [the latest release](https://github.com/chingunhub/mongo-graphql-react/releases/latest) is 0.5.3 or newer. The installer replaces the icon and keeps your progress. This fixes an issue where macOS could stop the course and its private MongoDB as soon as the launcher exited.

To run it from this repo instead, you need [Node 24 or newer](https://nodejs.org) and [MongoDB](https://www.mongodb.com/try/download/community) running on `127.0.0.1:27017`.

```bash
npm ci
npm run app
```

The installer includes a built copy of the app. A source checkout builds the interface on first launch. The shortcut and `npm run app` open [Forge Academy](http://127.0.0.1:22481).

On a Mac, **⌘W** closes the course tab or window. Once your work is saved, ordinary reading and editing can close without a warning. After the last window closes, Forge allows about eight seconds for a reload or profile change, lets grading finish, then stops the server and its project previews. **API → Stop Forge Academy** stops the app for all open windows.

If the window feels slow, choose **API → Check scrolling** on a long page. Scroll up and down for five seconds. The report identifies the browser, server architecture, startup time and gaps between frames. It stays on this device. **Copy results** copies the numbers without your code, chats or profile.

To leave the server running without a window, use `npm run app -- --no-open`. Stop it with `npm run app -- stop`. The default ports are 22481 for the course, 22482–22483 for Taskforge, 22484–22485 for Relaydesk and 22486 for the installed copy's private MongoDB. The launcher leaves your system MongoDB running.

If something doesn't work, this checks your setup and prints a fix for each problem:

```bash
npm run doctor
```

On Windows you can also add a desktop icon:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-shortcut.ps1
```

The local server keeps your working files and course progress in `data`. Reading position, private notes, practice case reminders, open tabs and code versions live in this browser profile. Clearing site data erases these browser extras. The server's progress export does not include them.

Upgrading from 0.5.0 or earlier? The new address has its own browser storage. Open **Profiles** in your original save and choose **Import notes and versions from the old address**. In the same browser, this copies missing entries from port 4500. Reload once to see them. The old address opens only for this import. Existing entries, API keys and saved code stay untouched.

## Start over or switch saves

Choose **Start fresh** next to Continue on Home. Give the new profile a name and select **Create profile**. Your new save starts at lesson one with the starter code, no completions, a fresh review schedule and empty mentor conversations. Your existing save is called **Original** until you rename it.

Use **Profiles** (the folder in the top bar) from any lesson to switch back. Each save shows its last activity and a completion count. The pencil changes its name. Creating a profile keeps every other save intact. The app saves pending edits before switching and stays put if a save fails.

Profiles are local playthroughs on one computer. The most recently selected one opens by default in that browser. Other open tabs keep their own profiles. Personal projects, notes, checks, code versions and mentor threads stay separate. The finished sample projects, device API keys and theme are shared. Clearing a demo database affects the sample for everyone. A profile is not a private login.

## When you're coding

- **See example** opens a related walkthrough right in the brief. You can move the brief, results or mentor into its own window. Allow pop-ups for the local app if the browser asks.
- **Run** (Ctrl/Cmd + Enter) tries your code without grading it. The playground can record queries, validation, resolvers and DataLoader batches. In **Replay**, pick a step and follow its source link. In supported Apollo previews, inspect cache changes as you interact with the UI.
- **Versions** keeps recent runs and pins in this browser. Compare files or run two versions with the same playground to find the first recorded difference. Restoring pins a copy of the current code first.
- **Submit** (Ctrl/Cmd + Shift + Enter) runs the hidden checks. Start at the first failure. The reference solution opens after a pass or three attempts. **Ctrl/Cmd + S** formats supported files and saves.
- **Find the first mistake** offers short investigations with different examples. These optional cases have their own reminders. Graded reviews have separate drafts and leave your original exercise intact.

## The AI mentor (optional)

The **Mentor** button opens a chat about whatever lesson or exercise you have open. It nudges before it tells: it asks what you've tried, points you at the right file or test, and only shows more when you're stuck. It never edits your files, and running the tests from the chat doesn't count as an attempt. It won't read the finished solution until you've passed the exercise or tried it three times, the same rule as the **Solution** tab.

It's off until you add your own API key from [OpenAI](https://platform.openai.com/api-keys) or [Anthropic](https://console.anthropic.com/settings/keys) in the mentor's settings. Here's what happens to the key and your work:

- **The key** stays in the app's memory and is forgotten when the server stops. If you tick **Remember on this computer**, it's saved encrypted with your Windows account (DPAPI) or in the Mac Keychain. It's never written to your progress, the progress export, the logs or the chat history, and **Forget** removes it.
- **What's sent**, only to the provider you picked, only when you send a message: the open lesson or exercise, the files the mentor asks to read, test results and a short note on your progress.
- **Conversations** are kept in `data/mentor` on your computer. They're left out of the progress export, and you can delete them from the settings.
- **Cost** goes to your own account. With GPT-6.1 Terra, the first message about an item cost 0.3–0.7¢ in our tests and a follow-up under 0.2¢. The panel shows what the session has cost so far.

### Talking to it (OpenAI key only)

With an OpenAI key, **🎙 Talk** in the mentor panel starts a voice call, like having an instructor beside you. It follows what you do while you work: what you save, your test results, the hints you open, the part of a lesson you're reading. Now and then it speaks up on its own, with a short word about an edit or a check-in when the same test keeps failing. The **Nudges** switch turns that off, so it only answers. When code would help, it puts a snippet in the chat panel instead of reading it out. You can also type during a call, to paste an error for example, and it answers out loud. What was said is kept with the chat, so you can carry on by typing.

- **Voice** uses OpenAI’s [GPT-Live 1.2](https://developers.openai.com/api/docs/models/gpt-live-1.2) by default. The call details show the voice model alongside the model that helps with code and tools. Set `FORGE_MENTOR_VOICE_MODEL` before starting the server to override only the voice model.
- The mentor speaks English even when you use the Mongolian interface.
- **Use headphones.** Through laptop speakers the mentor hears itself.
- **What's sent**: your microphone audio goes straight from the browser to OpenAI during the call. The same item details as the chat go through the app, which still keeps your key to itself.
- **Cost**: voice is $0.05 a minute, plus a little for the model that does the thinking. Calls in our tests came to about 5–10¢ a minute. The call bar shows the running cost, and at $2 the call stops listening and asks whether to keep going.

The mentor follows the section, example and playback step you're looking at, or your open file, selected line numbers and results tab. Your private notes stay in the browser. **Ask** can put a selected passage or code snippet in your draft. Review it before sending.

Drag the helmet to move the launcher. Dock the panel, float it or open it on a second display. Minimizing during a call keeps the call live, with mute and hang-up in the toolbar. To stop the call, use **End** or close the mentor panel.

## Checking a source build

For macOS packaging changes, use **Check Mac browser performance** on the candidate branch and **Check Mac update** after publishing. Both checks start the installed `.app` through Launch Services. Running `npm run app` alone skips this path. For a manual check, quit the course, open the desktop icon, wait ten seconds, reload, and confirm you can resume. Close the last window, wait for shutdown, then launch again from Applications.

After `npm ci`, run `npm run typecheck`, `npm run test:platform` and `npm run verify:translations`. To exercise the built interface, run `npm run verify:studio -- --all`. This starts temporary services, uses a fresh profile and simulates voice without a microphone or API key. It checks all 62 lessons and all 75 briefs at six widths. Omit `-- --all` for the shorter learner journey. Set `FORGE_MONGOD` and `FORGE_CHROME` to the relevant executables if discovery fails.

## Good to know

The sandbox runs your code as a normal program with your own permissions. That's fine for your own code on your own computer, and it's why the course isn't hosted. Don't paste in code you don't trust.

## Credits

The interface uses locally bundled DM Sans, Space Grotesk, JetBrains Mono and Lucide icons. The production build includes third-party notices in `dist/web/third-party.md`.

Modules 24 and 25, and the parts of modules 15, 18, 19 and 21 that compare Relaydesk with real code, study the open-source [erxes](https://github.com/erxes/erxes) project. Thanks to its maintainers for building in the open.

## License

Copyright 2026 Chingun. Licensed under the [GNU Affero General Public License v3.0](LICENSE). You're free to use, change and share the course under those terms.
