# Statistics

**Statistics**, in the main menu, counts the issues you may read: how many are open, how they spread, and how the work flows week after week. It starts with seven charts, and becomes yours as soon as you add, change or remove one. It shows to whoever holds _See statistics_ in at least one project.

## What it shows

**Project**, at the top, chooses between **All my projects** and one project; the choice is kept in the address, so a link shows the same thing to whoever may see it. Past fifty projects, a search field under the list finds the others.

| Card                              | What it counts                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| Open issues                       | The issues not closed                                                                |
| Average time to close             | From creation to closing, among the issues closed in the last 30 days                |
| Open issues by status             | Statuses of one name count together across projects                                  |
| Open issues by priority           | From the most urgent                                                                 |
| Open issues by assignee           | The largest first, **Unassigned** among them                                         |
| Open issues by project            | Only for all your projects                                                           |
| Created and closed, last 12 weeks | Two bars a week, weeks starting on Monday (UTC); point at a week to read its figures |

A chart shows its 50 largest groups, and counts the rest together as **Others**.

## Your own charts

**Add a chart** asks what to count and how to show it. The menu of a chart (**⋮**) edits it, moves it up or down, or removes it; its handle and its corner [arrange the page](#arranging-the-page). Your charts are yours alone: nobody else sees them, and each person arranges their own page. You may keep up to 30.

| Choice     | What it sets                                                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project    | **The one the page shows** follows the choice at the top of the page; a project pins the chart to it, which its card then tells beside its title                                       |
| Shown as   | **Bars** (one for each group), **A figure**, **A column a week**, or **Created and closed, by week**                                                                                   |
| Measure    | **Number of issues**, **Average time to close**, or the **sum** or **average** of a number property (a duration reads as a time)                                                       |
| Grouped by | Status, priority, category, assignee, project, or **A property**: a list, a multiple choice, a person or a checkbox. For a column a week: the week issues were created, or were closed |
| Issues     | Open, closed, or both                                                                                                                                                                  |
| Period     | How far back issues are read: by when they were closed for a time to close or a week of closing, by when they were created otherwise                                                   |
| Filters    | One priority, one category, and the assignee: anyone, you, or nobody                                                                                                                   |

A chart that follows the page offers the properties of the instance; pinned to a project, it also offers that project's own properties. An issue with several choices of a multiple choice counts once for each; issues without a value count under **No value**, and those without the number measured are left out of its sum and average.

The first change turns the seven default charts into your own, which you may then edit like any other. **Back to the default charts** removes yours for good and brings the seven back.

If you lose _See statistics_ in the project a chart is pinned to, the chart says so and shows nothing more, until you remove it.

## Arranging the page

The page is a grid of four columns on a wide screen, two on a tablet and one on a phone. A chart takes one to four columns and one to four rows; charts follow one another, and a smaller one fills a hole left by a larger one.

- **Move a chart** by the handle before its title: drag it onto the chart whose place it takes. With the keyboard, press Space on the handle, move with the arrow keys, and press Space again to drop it (Escape puts it back).
- **Resize a chart** by its bottom right corner: drag it, and the chart snaps to the columns and rows. With the keyboard, the arrow keys on the corner change the width (left and right) and the height (up and down).

What does not fit in a chart scrolls inside it. On a narrower screen a chart keeps its height and takes the columns there are; its width comes back on a wider one.

## What is counted

Only the issues you may read, in the projects where you hold _See statistics_: two people looking at the same page may read different figures. Whoever reads only their own issues counts only those. Archived projects are left out of **All my projects**, and still show when chosen.

_See statistics_ is given role by role in **Settings › Roles and permissions**. Administrators and the Team role hold it at first; the Requester role does not.
