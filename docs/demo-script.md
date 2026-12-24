# Demonstration script

10 minutes in total: 5 minutes of slides and 5 minutes of a live demonstration. If something fails, use the demo mode of the website.

## One hour before the defence

- [ ] Run `smoke-test.sh` with the website address: five OK lines
- [ ] Open the website in an incognito window and on a phone over mobile internet
- [ ] Ask for one hint: Lambda wakes up
- [ ] Open the tabs: the website, the CloudWatch dashboard, the Lambda logs, `terraform/main.tf` on GitHub
- [ ] Check in AI Studio how many requests are left for today

## Live demonstration

| Time | What we do | What we say | Who |
|---|---|---|---|
| 0:00–1:00 | Open the website on a phone by the QR code, draw `2x + 5 = 17`, press «Распознать» | The picture went to Gemini and came back as a formula. We do not store the picture | Anelya |
| 1:00–2:00 | «Подсказка», then «Следующий шаг» | We do not give the answer at once. A study showed that ready answers improve practice and make exam results worse | Anelya |
| 2:00–3:00 | Start a test, close the tab, open it again | The attempt is cancelled. The server decides, not the browser | Dias |
| 3:00–4:00 | Lambda logs: a `gemini_call` line. Dashboard: p50 and p95 | The data went through CloudFront, API Gateway, Lambda and DSQL. The logs do not contain the text of the problem | Danial |
| 4:00–5:00 | `terraform/main.tf`, then `terraform plan`: no changes | Five modules, 51 resources. The code matches what is deployed | Danial |

If something does not open, do not fix it in front of the committee: switch to the demo mode in the website settings and continue.

## Questions to be ready for

**Why Lambda if Java starts slowly?** SnapStart is on: AWS starts Spring once, takes a memory snapshot and restores copies from it. It is free for Java.

**Why not DynamoDB, as in the first plan?** The mistake analysis joins answers, attempts and tests and groups them by topic. In SQL it is one query, in DynamoDB we would have to keep separate counters.

**How is Aurora DSQL different from ordinary PostgreSQL?** There is no server and no password, and we pay per request. Instead of locks, a conflict is found when a transaction is committed, so the code repeats it (`DbRetry`).

**Where is the Gemini key stored?** In Parameter Store. Lambda reads it with its IAM role. The key is not in git, in the state or in environment variables, and we can show that.

**What if Gemini does not answer?** We wait 12 seconds for the main model and then call the fallback. If it does not answer either, the student sees a message, and the tests keep working.

**How is the service protected from prompt injection?** The rules are in the system prompt, and the student's text is inside tags and is treated as data. The model has no tools, so it cannot do harm. Five attacks are part of the evaluation set.

**What if someone presses the button a thousand times?** API Gateway lets through two requests per second, and after 40 requests a day this student is refused.

**Why a VPC if Lambda works without it?** To limit outbound connections to two ports. The IPv6 gateway is free, so the network costs nothing.

**How was p95 measured?** `tests/load/measure.js` in a browser in Almaty: 50 page loads, 200 API requests in 5 threads and 50 AI requests, time to the last byte.

**How were correct answers counted?** 30 requests; the `check_answers.py` script compares every answer with the reference in SymPy, and 29 match. Two raters also scored the answers and gave the maximum to all of them, so the automatic check is the main number.

**What happens with a thousand students?** AWS stays almost free. The Gemini limit ends first: 500 requests per day against the 2000 needed; a paid plan would cost about 116 dollars per month.

**Where is EduFix weaker than similar products?** Fewer topics, no answer check by a math engine on the website, no mobile app and no offline mode.

**What did the AI assistant do?** The answer is in the “Use of AI” section of the report. Everyone must be able to explain their part of the code.
