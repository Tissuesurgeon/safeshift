# SafeShift: guide for judges

**Install link:** [Install SafeShift (Jira + Confluence)](https://developer.atlassian.com/console/install/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6?signature=AYABeP4eRc0Z8BWsAivoVM3f72EAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgfg8jA7ZJSIpc1hcnEDCyQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDPlUQ7GCSFTg%2F2tgSAIBEIA7CA5wHHW3ie2X%2FsnuSpfRaWOYknKa3hiFZbS3eIkWOkrkoHbLSkrPtrEhDx7UXqeMt0NZYZbkZFB0lz8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHXOgUTo%2FUPMf0sp2h5DBX8AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTRmn8V5ohtildJRJAgEQgDunvqV9Pp3zPDGTnFzMRxb2vaYy6iUiYrQ62GCRf9Fkj9UYBmx4ple4mAI4dsVKAsxQx3KQInpu9QYa3wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVsqrr%2BIRddN3fX%2BgU4gg34AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwNoRyYJmU4jc61QuACARCAO0v6vJQBZMLPEaRaYK3SXh2%2F%2FGRK6GZFqHxWn5dwYPuXRIpt4yoIPZ9DPeZvo9QHFGCBSfh2DOxbDp5%2FAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKRY2MFBEcqeN9GDVomQaij%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJgfAoSJ39aKLhW9HvPx6rX%2F2yhtaCjebOUy2hhA%2F0fH%2FayIj0SoRapQ5wC1%2BQ6iDTgTmug6A0J6MZXUy0Htic0I%2FU%3D&product=jira&product=confluence)

## 1. What SafeShift is

SafeShift helps ward nurses hand over a night shift safely. It spots possible incidents in shift notes, reports them in one tap, drafts the handover into Confluence, and alerts safety leads to patterns across shifts. It works as a Jira app, a Rovo agent and MCP tools.

**All data is made up: beds and initials only.**

## 2. Requirements

- You are a **site admin** of the Atlassian site you install on.
- **Jira** (required) and **Confluence**. The install link is set up for both, so the site needs both.
- **Jira Service Management** (optional). Without it, incidents are created as Jira issues labelled `ss-incident`.
- **Rovo**, for the agent only. Rovo Chat is missing on some free developer sites; the rest of the app works without it. (Forge demo sites from `forge site provision` include Rovo.)
- At install, approve the permissions, including the **AI (Forge LLM)** one.

## 3. Install

1. Open the install link above while logged in as the site admin.
2. Choose your site, then **Jira**, then **Install**. Approve the permissions.
3. Connect Confluence: either on the install screen, or at **admin.atlassian.com → Apps → Sites → *your site* → Connected apps → SafeShift → connect Confluence**.
4. Wait 1 to 2 minutes for the app to appear.

![Install screen](img/01-install.png)

## 4. Set up in 2 minutes

1. In Jira, open **Apps → SafeShift**. The first run opens setup. You can also go to **Jira settings → Apps → SafeShift setup**.
2. **Ward project:** pick a Jira project. If none is listed, create one named **SafeShift Ward** (any template) and refresh.
3. **Handover space:** pick a Confluence space.
4. **Incidents:** pick a service desk and a request type that requires only summary and description. For a new desk, create a service project from the *General service management* or *IT* template. Without JSM, tick **Log incidents as Jira issues instead**.
5. Click **Save setup**.
6. Click **Make me a safety lead**.
7. Click **Load sample ward** and wait about 1 minute.

![Setup](img/02-setup.png)

## 5. Five-minute guided tour

This follows the demo video. The demo clock is fixed at 06:18 after the sample night shift, so you see the same ward any day.

1. **Overview:** Ward B after the night shift. Look for the riskiest patients first (Bed 07, an unwitnessed fall) and the time left before handover.
2. **Review notes:** the night's shift notes. Flagged notes highlight the exact words that triggered the flag and say whether AI or rules found it.
3. **Report in one tap:** on the Bed 07 fall, click **Report in one tap**. The report is prefilled. Check it and press **Send**. The note shows **Reported** with the new issue or request key.
4. **Write handover:** SafeShift drafts the handover per patient. Read and edit the cards.
5. **Publish handover:** the handover is published to Confluence as you.
6. **Open in Confluence:** the handover page is under "SafeShift handovers" in your space.
7. **I've read:** back in SafeShift, acknowledge the handover. A "Read by …" comment appears on the Confluence page.
8. **Safety lead:** open the Safety lead view. Patterns, Trends, Learning and Incidents use the 14 days of sample history.
9. **Approve a pattern:** on a pattern card, click **Add to handovers**, check the text nurses will see, and confirm.
10. **Write handover again:** the approved safety alert now appears in the handover, marked "Approved by … (safety lead)".

![Overview](img/03-overview.png)
![Report in one tap](img/04-report.png)
![Handover](img/05-handover.png)
![Safety lead](img/06-safety-lead.png)

## 6. Try the Rovo agent

1. Open **Rovo Chat** and choose the **SafeShift** agent.
2. Try the 4 conversation starters:
   - *Summarise last night on Ward B*
   - *Any possible incidents in tonight's notes?*
   - *Draft the handover for Ward B*
   - *What safety patterns are we seeing on night shifts?*
3. Then ask: **Report the fall in Bed 07**. The agent shows a report and asks you to confirm before it creates anything.
4. Ask for a patient's name or date of birth. The agent refuses, because SafeShift uses beds and initials only.

## 7. Try the MCP tools

1. A site admin enables the tools: **admin.atlassian.com → Apps → Sites → *your site* → Connected apps → SafeShift → enable MCP tools**.
2. Connect a client to `https://mcp.atlassian.com/forge/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6` and sign in with OAuth. For Claude Code:
   `claude mcp add --transport http --scope user safeshift https://mcp.atlassian.com/forge/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6`, then `/mcp` → safeshift → Authenticate.
   You can also add the tools to a custom agent in Rovo Studio.
3. Tools: `get_ward_safety_trends`, `get_handover`, `create_incident`, `get_shift_notes`, `list_safety_patterns`. `create_incident` only previews until you call it again with `confirmed: true`.
4. Open-source skill that teaches agents these workflows: _TODO: public repo URL_

## 8. Reset

In setup, click **Remove sample data**, then **Load sample ward** again.

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| SafeShift isn't in the Apps menu | Wait 1 to 2 minutes and refresh. |
| Confluence shows ✗ in setup | Connect Confluence in admin.atlassian.com → Connected apps → SafeShift. |
| JSM request fails | In setup, tick **Log incidents as Jira issues instead**. |
| No Rovo Chat | Your site plan doesn't include it. The rest of the app works. |
| AI unavailable | Rules and templates take over, and labels say so. |
| No patterns yet | The scan runs hourly. On Safety lead → Patterns, click **Run scan now**. |

## 10. Privacy and safety

- Sample data only: bed number and initials, no real patient identifiers.
- No data leaves Atlassian: the app declares no external egress, and the AI runs on Forge LLM.
- People stay in control: detection only flags notes, a nurse sends each incident, a nurse publishes each handover, and only a safety lead can put a pattern alert into handovers.
