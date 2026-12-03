# The Grammar Logic

The editable course lives in `public/grammarlogic/catalog.json`. A grammar issue has a permanent code and a place in one of the five stages. Activities have their own permanent codes and can belong to several issues. A new assignment selects existing activity codes. A new issue or activity becomes available for every future assignment. Keep learner evidence and individual selections outside the public website.

Edit an existing record in place. To add an issue, give it a unique code and a stage. The build inserts new issues in that stage and generates their permanent addresses. To add a practice, give it an ID, issue codes, directions and items using the existing activity schema. The build regenerates the course index, numbered paper worksheets, individual activity and game pages, book page links and code exports from these records. The full reference books remain available at their existing addresses.

Run `node scripts/grammarlogic/build.cjs` from a checkout to render the public course. After reviewing a change, run `python3 scripts/grammarlogic/inventory.py` to record the new public file checksums. The standard production build checks these files alongside the rest of the site.
