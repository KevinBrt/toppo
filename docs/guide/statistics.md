# Statistics

**Statistics**, in the main menu, counts the issues you may read: how many are open, how they spread, and how the work flows week after week. It starts with seven charts, and becomes yours as soon as you add, change or remove one. It shows to whoever holds _See statistics_ in at least one project.

## What it shows

**Project**, at the top, chooses between **All my projects** and one project; the choice is kept in the address, so a link shows the same thing to whoever may see it. Past fifty projects, a search field under the list finds the others.

| Card                              | What it counts                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------ |
| Open issues                       | The issues not closed                                                          |
| Average time to close             | From creation to closing, among the issues closed in the last 30 days          |
| Open issues by status             | A bar for each status; statuses of one name count together across projects     |
| Open issues by priority           | A ring: the share of each priority, from the most urgent                       |
| Open issues by assignee           | The largest first, **Unassigned** among them                                   |
| Open issues by project            | Only for all your projects                                                     |
| Created and closed, last 12 weeks | Two lines, weeks starting on Monday (UTC); point at a week to read its figures |

A chart shows its 50 largest groups, and counts the rest together as **Others**; a ring shows its five largest. Point at a bar, a slice or a week to read its figure.

## Your own charts

The page only shows your charts until you choose **Customize**: nothing moves by accident while you read. **Done** goes back to reading; each change is saved as you make it.

While customizing, **Add a chart** asks a few questions beside a preview of the chart, drawn from your own figures as you answer. The chart is called as its choices read (_Open issues by priority_) until you give it a title of your own. The menu of a chart (**⋮**) edits it, moves it up or down, or removes it; its header and its edges [arrange the page](#arranging-the-page). Your charts are yours alone: nobody else sees them, and each person arranges their own page. You may keep up to 30.

| Question                     | What it sets                                                                                                                                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What do you want to measure? | **Number of issues**, **Time to close** (the average, from creation to closing), **A number property** (its sum or its average; a duration reads as a time), offered where there is one, or **Created and closed**: two lines through the weeks |
| How to show it?              | **Bars**, **Horizontal bars** (for names of any length), a **Ring** (the share of each group, for a number of issues or a sum), a **Line** (through the weeks), or a **Key figure**                                                             |
| Group by                     | Status, priority, category, assignee, project, **A property** (a list, a multiple choice, a person or a checkbox), or the week issues were created or closed. A line runs through weeks and a ring never does: choosing one sets the other      |
| Issues                       | Open, closed, or all                                                                                                                                                                                                                            |
| Period                       | The last 7, 30 or 90 days, or always: by when issues were closed for a time to close or a week of closing, by when they were created otherwise                                                                                                  |
| Project                      | **The one the page shows** follows the choice at the top of the page; a project pins the chart to it, which its card then tells beside its title                                                                                                |
| Filters                      | One priority, one category, and the assignee: anyone, you, or nobody                                                                                                                                                                            |

A chart that follows the page offers the properties of the instance; pinned to a project, it also offers that project's own properties. An issue with several choices of a multiple choice counts once for each; issues without a value count under **No value**, and those without the number measured are left out of its sum and average.

The first change turns the seven default charts into your own, which you may then edit like any other. **Back to the default charts** removes yours for good and brings the seven back.

If you lose _See statistics_ in the project a chart is pinned to, the chart says so and shows nothing more, until you remove it.

## Arranging the page

The page is a grid of twelve columns on a wide screen, six on a tablet and one on a phone. A chart takes two to twelve columns and two to twelve rows; charts follow one another, and a smaller one fills a hole left by a larger one.

All of this while customizing:

- **Move a chart** by its header, the whole band its title is in: it follows the pointer, a dashed place shows where it would land, and the others glide out of its way as it goes. With the keyboard, press Space on the handle before the title, move with the arrow keys, and press Space again to drop it (Escape puts it back).
- **Resize a chart** by its right edge for its width, its bottom edge for its height, or its bottom right corner for both: drag it, and the chart follows the pointer while a dashed place shows the columns and rows it would take; let go, it settles there. With the keyboard, the arrow keys on the corner change the width (left and right) and the height (up and down).

What does not fit in a chart scrolls inside it. On a narrower screen a chart keeps its height and takes the columns there are; its width comes back on a wider one.

## What is counted

Only the issues you may read, in the projects where you hold _See statistics_: two people looking at the same page may read different figures. Whoever reads only their own issues counts only those. Archived projects are left out of **All my projects**, and still show when chosen.

_See statistics_ is given role by role in **Settings › Roles and permissions**. Administrators and the Team role hold it at first; the Requester role does not.
