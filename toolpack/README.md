# Lottrace free tool pack

The same reading method and the same three rules the Lottrace app uses, for
one supplier document at a time, in the assistant you already have.

| Folder | For | Rules applied by |
|---|---|---|
| `../skills/lottrace-origin-check/` | Claude (a skill folder) | Script (`check_lot.py`) |
| `chatgpt/` | A ChatGPT project | Script, run with the code tool |
| `copilot/` | A Microsoft 365 Copilot agent | The assistant, following `RULES.md` |
| `any-assistant/` | Anything else | The assistant, following `RULES.md` |

`RULES.md` is the rules in plain tables. `INTEGRATION-POINTS.md` (in the skill
folder) lists the seven moments in an order where this check belongs.

Do not paste export-controlled or CUI documents into an assistant unless your
own policy allows it. Lottrace is based in Atlanta, Georgia. [APP URL]
